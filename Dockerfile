# Patrimo auto-hébergé : voir « Installer avec Docker » dans le README.
FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Dépendances d'abord (cache), outils compris : prisma (migrations) et tsx
# (données initiales, création du compte) servent au démarrage.
COPY package.json package-lock.json prisma7.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000
ENTRYPOINT ["sh", "docker/demarrage.sh"]
