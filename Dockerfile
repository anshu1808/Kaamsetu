FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

ENV NODE_ENV=production
COPY . .
RUN npm run build

ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
