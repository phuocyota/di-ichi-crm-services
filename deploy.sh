set -e

echo "👉 Pull code từ branch develop..."
git pull

echo "👉 Cài/cập nhật dependencies..."
npm install --no-audit --no-fund

echo "👉 Build project..."
npm run build

echo "👉 Áp dụng database migrations..."
npm run migration:run

echo "👉 Reload PM2 processes..."
pm2 startOrReload ecosystem.config.js

echo "✅ Deploy thành công!"
