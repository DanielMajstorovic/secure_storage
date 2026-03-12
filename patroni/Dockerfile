FROM postgres:15

RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    python3-venv \
    curl \
    && python3 -m venv /opt/patroni \
    && /opt/patroni/bin/pip install --no-cache-dir patroni[etcd3] psycopg2-binary \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

ENV PATH="/opt/patroni/bin:${PATH}"

COPY patroni.yml /etc/patroni/patroni.yml
COPY setup.sh /etc/patroni/setup.sh
RUN sed -i 's/\r$//' /etc/patroni/setup.sh && chmod +x /etc/patroni/setup.sh

USER postgres

ENTRYPOINT ["patroni", "/etc/patroni/patroni.yml"]
