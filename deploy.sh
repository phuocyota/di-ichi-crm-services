set -e

echo "👉 Pull code từ branch develop..."
git pull

echo "👉 Cài/cập nhật dependencies..."
npm install --no-audit --no-fund

echo "👉 Build BE: HTTP API và Socket.IO dùng chung NestJS process..."
npm run build

echo "👉 Áp dụng database migrations..."
npm run migration:run

echo "👉 Reload API và Socket.IO cùng các PM2 workers..."
pm2 startOrReload ecosystem.config.js

echo "✅ Deploy thành công!"
