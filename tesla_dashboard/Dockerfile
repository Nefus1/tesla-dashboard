# The Supervisor builds with this directory as context. Fetch an immutable app
# revision instead of duplicating the app here or tracking a moving branch.
FROM node:22-alpine AS source
RUN apk add --no-cache git
ARG DASHBOARD_REF=90a571d63891e386b508c224d59b0ed63662f3a3
WORKDIR /src
RUN git init && git remote add origin https://github.com/Nefus1/tesla-dashboard.git \
    && git fetch --depth=1 origin "$DASHBOARD_REF" && git checkout --detach FETCH_HEAD

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=source /src/package.json ./
COPY --from=source /src/server ./server
COPY --from=source /src/public ./public
# /data is managed and backed up by Supervisor. No host mounts or published ports.
CMD ["node", "server/addon.js"]
