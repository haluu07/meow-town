# The same reviewed Web export is served on the VPS and on Vercel.
# Verify every file and derive the identity / gzip WASM forms off the hot path.
FROM node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS assemble
WORKDIR /build
COPY deploy/prepare.mjs deploy/snapshot.json ./
COPY deploy/cloud/ ./cloud/
COPY public/ ./site/
COPY deploy/build/ ./site/
RUN node prepare.mjs

FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
COPY deploy/nginx.conf /etc/nginx/nginx.conf
COPY --from=assemble /build/site/ /srv/meow/
USER 101:101
RUN nginx -t
EXPOSE 8080
STOPSIGNAL SIGQUIT
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 CMD ["wget","-q","-O","/dev/null","http://127.0.0.1:8080/godot/"]
ENTRYPOINT ["nginx"]
CMD ["-g","daemon off;"]
