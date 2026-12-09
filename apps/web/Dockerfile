FROM node:22-alpine

WORKDIR /app

COPY . /app

EXPOSE 3000

CMD ["node", "-e", "require('http').createServer((_, res) => res.end('TRAXI Web scaffold (Phase 3)')).listen(3000)"]
