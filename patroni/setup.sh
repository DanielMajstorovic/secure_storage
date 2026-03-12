#!/bin/bash
set -e

psql -U postgres <<-'EOSQL'
CREATE ROLE storage_user WITH LOGIN PASSWORD 'storage_pass' CREATEROLE CREATEDB;
CREATE ROLE repl_user WITH LOGIN PASSWORD 'repl_pass' REPLICATION;
CREATE DATABASE storage_db OWNER storage_user;
EOSQL

echo "Post-bootstrap: users and database created."
