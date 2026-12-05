FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

COPY . .

RUN DATABASE_PATH=:memory: node -e "const db = require('./database'); db.ready.then(() => db.close(error => { if (error) { console.error(error); process.exitCode = 1; } })).catch(error => { console.error(error); db.close(() => { process.exitCode = 1; }); });"

RUN mkdir -p /app/data

EXPOSE 5000

CMD ["npm", "start"]