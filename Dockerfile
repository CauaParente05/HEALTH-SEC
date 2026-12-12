# syntax=docker/dockerfile:1
# =====================================================================
# HEALTH-SEC · Sala de Vacina (UBS)
# Imagem da aplicacao Java pura (servidor HTTP do JDK + JDBC).
# Multi-stage: 1) compila com o JDK e baixa o driver; 2) roda no JRE.
# O banco MySQL roda em outro container (ver docker-compose.yml).
# =====================================================================

# ---- Stage 1: build ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app

# Driver oficial MySQL Connector/J (mesma versao do README: 9.7.0).
ARG CONNECTOR_VERSION=9.7.0
ADD https://repo1.maven.org/maven2/com/mysql/mysql-connector-j/${CONNECTOR_VERSION}/mysql-connector-j-${CONNECTOR_VERSION}.jar \
    /app/lib/mysql-connector-j-${CONNECTOR_VERSION}.jar

# Compila (equivale ao scripts/build.bat).
COPY src ./src
RUN javac -encoding UTF-8 -d out -sourcepath src src/br/cesar/vacinas/App.java

# ---- Stage 2: runtime ----
FROM eclipse-temurin:21-jre
WORKDIR /app

# Artefatos compilados, driver e arquivos estaticos do front.
COPY --from=build /app/out ./out
COPY --from=build /app/lib ./lib
COPY web ./web

# Entrypoint gera config/app.properties a partir das variaveis de ambiente.
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

# Em container escutamos em todas as interfaces (host configuravel via env).
ENV SERVER_HOST=0.0.0.0 \
    SERVER_PORT=8080

EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
