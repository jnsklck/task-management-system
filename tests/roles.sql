CREATE ROLE pad LOGIN PASSWORD 'synthetic-private';
CREATE ROLE migrator LOGIN PASSWORD 'synthetic-private-migration';
ALTER DATABASE pad OWNER TO migrator;
