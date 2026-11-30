FROM node:20-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json* .npmrc ./
COPY frontend/package.json ./frontend/package.json
COPY packages/api-client/package.json ./packages/api-client/package.json
RUN npm ci

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=development
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/package.json ./package.json
COPY frontend ./frontend
COPY packages/api-client ./packages/api-client
WORKDIR /app/frontend
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]
