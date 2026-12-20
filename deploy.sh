set -e

echo "👉 Pull code từ branch develop..."
git pull

echo "👉 Cài/cập nhật dependencies..."
# Cài bằng pnpm (store dùng chung, tiết kiệm dung lượng); package-lock.json vẫn là nguồn chuẩn
pnpm import && pnpm install --frozen-lockfile --config.node-linker=hoisted --allow-build=esbuild --allow-build=canvas --allow-build=sharp --allow-build=bcrypt --allow-build=msgpackr-extract --allow-build=@swc/core --allow-build=@prisma/engines --allow-build=prisma --allow-build=argon2 --config.strict-dep-builds=false

echo "👉 Build BE: HTTP API và Socket.IO dùng chung NestJS process..."
npm run build

migration_mode=$(node scripts/pending-trigger-cutover.cjs)
case "$migration_mode" in
  maintenance|reload) ;;
  *) echo "Không xác định được migration deployment mode" >&2; exit 1 ;;
esac
if [ "$migration_mode" = "maintenance" ]; then
  echo "👉 Dừng workers cũ trước khi chuyển trigger sang application guards..."
  if pm2 describe di-ichi-crm-services >/dev/null 2>&1; then
    pm2 stop di-ichi-crm-services
  fi
fi

echo "👉 Áp dụng database migrations..."
npm run migration:run

echo "👉 Reload API và Socket.IO cùng các PM2 workers..."
pm2 startOrReload ecosystem.config.js

echo "✅ Deploy thành công!"
