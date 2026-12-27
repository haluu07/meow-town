FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY *.mjs ./
ENV NODE_ENV=production
# The database authenticates the Unix socket peer, never a network address.
USER 65534:65534
EXPOSE 3000
HEALTHCHECK --interval=25s --timeout=4s --start-period=4s --retries=3 CMD ["wget","-q","-O","/dev/null","http://127.0.0.1:3000/api/health"]
CMD ["node","server.mjs"]
