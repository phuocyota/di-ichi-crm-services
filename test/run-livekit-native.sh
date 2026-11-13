#!/usr/bin/env bash
# Tạo/hủy duy nhất cluster PostgreSQL ephemeral riêng. Không đọc .env/DB_*.
set -euo pipefail
for binary in initdb pg_ctl psql node; do
  if ! command -v "$binary" >/dev/null 2>&1; then
    echo "BLOCKED: thiếu $binary; không chạy native PostgreSQL tests." >&2
    exit 2
  fi
done
cd "$(dirname "$0")/.."
test_root=$(mktemp -d "${TMPDIR:-/tmp}/livekit-native-XXXXXX")
test_root=$(cd "$test_root" && pwd -P)
test_data="$test_root/data"
cleanup() {
  status=$?
  trap - EXIT
  if [[ -f "$test_root/owned-by-livekit-test" ]]; then
    if [[ -f "$test_data/postmaster.pid" ]] && ! pg_ctl -D "$test_data" -m immediate -w stop >/dev/null 2>&1; then
      echo "BLOCKED: không stop được cluster test; giữ lại $test_root để operator kiểm tra." >&2
      exit 1
    fi
    rm -rf -- "$test_root"
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
touch "$test_root/owned-by-livekit-test"
marker=$(node -e "process.stdout.write(require('node:crypto').randomUUID().replaceAll('-',''))")
port=$(node -e "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close()})")
# Synthetic credential, chỉ dành cho cluster vừa tạo, không dùng credentials ứng dụng.
printf '%s\n' 'livekit-disposable-test-only' > "$test_root/password"
chmod 600 "$test_root/password"
initdb -D "$test_data" -U livekit_test_admin --auth-local=trust --auth-host=scram-sha-256 --pwfile="$test_root/password" >/dev/null
printf '%s\n' "$marker" > "$test_data/.livekit-disposable-marker"
pg_ctl -D "$test_data" -l "$test_root/postgresql.log" -o "-h 127.0.0.1 -p $port -k $test_root -c max_connections=40" -w start >/dev/null
unset PGHOST PGHOSTADDR PGPORT PGUSER PGDATABASE PGSERVICE PGSERVICEFILE PGOPTIONS PGSSLMODE PGSSLCERT PGSSLKEY PGSSLROOTCERT PGPASSFILE PGTARGETSESSIONATTRS
export PGPASSWORD='livekit-disposable-test-only'
# Tên/marker chỉ chứa hex do crypto tạo; không nhận SQL từ input.
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$port" -U livekit_test_admin -d postgres \
  -c "CREATE DATABASE livekit_sprint1_test_$marker OWNER livekit_test_admin" >/dev/null
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$port" -U livekit_test_admin -d postgres \
  -c "COMMENT ON DATABASE livekit_sprint1_test_$marker IS 'livekit-sprint1-disposable:$marker'" >/dev/null
export LIVEKIT_TEST_POSTGRES_URL="postgresql://livekit_test_admin:livekit-disposable-test-only@127.0.0.1:$port/livekit_sprint1_test_$marker"
export LIVEKIT_TEST_POSTGRES_MARKER="$marker"
export LIVEKIT_TEST_POSTGRES_DATA_DIR="$test_data"
export LIVEKIT_TEST_POSTGRES_DISPOSABLE=yes
# Deadline cứng: node:test timeout không đủ để hủy socket/query đang treo.
node - <<'JS'
const {spawnSync}=require('node:child_process');
const result=spawnSync(process.execPath,['--test','--test-reporter=tap','-r','ts-node/register','-r','tsconfig-paths/register','test/livekit-sprint1.integration.ts'],{stdio:'inherit',env:process.env,timeout:180000,killSignal:'SIGKILL'});
if(result.error){process.stderr.write('Native test process failed or exceeded deadline.\n');process.exit(1)}
process.exit(result.status ?? 1);
JS
