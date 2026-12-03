# Compact runtime for MongoDB Atlas Local: mongod + mongot + the Atlas runner.
#
# The official image ships a full JDK (build tools, jmods, sources) and the
# database tooling bundle (mongosh, mongodump, ...). The API never uses any of
# it: it talks to mongod through the Node driver and the runner orchestrates
# mongot itself. This image keeps only what the process tree needs.
#
# The official image is still the build source. Building needs it once; the
# resulting image is what runs and what a registry would distribute.
FROM mongodb/mongodb-atlas-local:8.0 AS trimmed

USER root
RUN rm -rf \
      /usr/bin/mongosh \
      /usr/bin/bsondump \
      /usr/bin/mongodump \
      /usr/bin/mongorestore \
      /usr/bin/mongoexport \
      /usr/bin/mongoimport \
      /usr/bin/mongofiles \
      /usr/bin/mongostat \
      /usr/bin/mongotop \
      /opt/mongot/bin/jdk/jmods \
      /opt/mongot/bin/jdk/man \
      /opt/mongot/bin/jdk/include \
      /opt/mongot/bin/jdk/legal \
      /opt/mongot/bin/jdk/lib/src.zip \
      /opt/mongot/bin/jdk/lib/ct.sym

# No base image: the copied tree already carries glibc, the JVM and the
# binaries. A distro base would only add a second copy of those libraries.
FROM scratch

COPY --from=trimmed / /

ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/opt/mongot

USER mongod
EXPOSE 27017
VOLUME ["/data/db", "/data/configdb"]
# The official image healthchecks through the runner, which needs no shell.
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=12 \
  CMD ["/usr/local/bin/runner", "healthcheck"]

CMD ["/usr/local/bin/runner", "server"]
