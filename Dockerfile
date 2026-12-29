FROM node:24.24.0 AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN npm run build

FROM node:24.24.0 AS runtime

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY --from=build /app/scripts/serve-ssr.mjs ./scripts/serve-ssr.mjs

ENV SSR_HOST=0.0.0.0
ENV SSR_PORT=4000
EXPOSE 4000

CMD ["node", "scripts/serve-ssr.mjs"]
