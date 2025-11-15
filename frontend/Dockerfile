# --- deps ---
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- build ---
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Con output: 'export', `next build` genera /app/out
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# --- runner estático ---
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# Copiamos sólo lo necesario para servir el estático
COPY --from=build /app/out ./out
# Servimos el contenido estático con `serve`
EXPOSE 3000
CMD ["sh","-c","npx serve@latest -s out -l 3000"]