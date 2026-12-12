#!/bin/bash
# =====================================================================
# Carrega o banco bd_vacinas_ubs na ORDEM exigida pelo README:
# criacao -> insercao -> indices -> views -> funcoes -> procedimentos -> triggers.
# Roda uma unica vez, na primeira subida do volume do MySQL.
# =====================================================================
set -euo pipefail

DB_DIR=/opt/db
MYSQL="mysql --default-character-set=utf8mb4 -uroot -p${MYSQL_ROOT_PASSWORD}"

# Necessario para criar funcoes/procedimentos com o binlog ligado.
$MYSQL -e "SET GLOBAL log_bin_trust_function_creators = 1;"

for script in criacao_tabelas insercao_tabelas indices views funcoes procedimentos triggers; do
  echo "[initdb] aplicando ${script}.sql"
  $MYSQL < "${DB_DIR}/${script}.sql"
done

echo "[initdb] banco bd_vacinas_ubs carregado com sucesso"
