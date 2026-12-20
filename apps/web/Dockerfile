FROM node:20-alpine

WORKDIR /app

ENV PNPM_HOME=/root/.local/share/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN corepack enable && corepack prepare pnpm@12.29.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install

WORKDIR /app/apps/web
COPY apps/web/ ./apps/web/

EXPOSE 5173

CMD ["pnpm", "dev", "--host", "0.0.0.0"]
