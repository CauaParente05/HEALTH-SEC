#!/bin/sh
# =====================================================================
# Gera config/app.properties a partir do ambiente e sobe o servidor.
# A senha tambem e lida de DB_PASSWORD diretamente por AppConfig.senha().
# =====================================================================
set -e

mkdir -p config

cat > config/app.properties <<EOF
db.url=${DB_URL:-jdbc:mysql://db:3306/bd_vacinas_ubs?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=America/Recife&characterEncoding=UTF-8}
db.user=${DB_USER:-ubs_vacinas_app}
db.password=${DB_PASSWORD:-}
server.host=${SERVER_HOST:-0.0.0.0}
server.port=${SERVER_PORT:-8080}
EOF

exec java -cp "out:lib/*" br.cesar.vacinas.App
