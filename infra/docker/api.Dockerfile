FROM node:20-alpine AS builder
WORKDIR /app
COPY apps/api/package.json apps/api/package-lock.json* ./
# postinstall runs `prisma generate`, so the schema has to be there first.
COPY apps/api/prisma ./prisma
RUN npm ci
COPY apps/api ./
RUN npm run build

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
USER node
EXPOSE 4000
CMD ["node", "dist/src/main"]
