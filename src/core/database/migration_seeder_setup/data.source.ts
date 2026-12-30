import { DataSource, DataSourceOptions } from 'typeorm';

import { SeederOptions } from 'typeorm-extension';
import InitSeeder from './seeds/init.seeder';
import { config } from '../../../config/config';

export const dataSourceOptions: DataSourceOptions & SeederOptions = {
  type: config.db.dialect,
  host: config.db.master.host,
  port: config.db.master.port,
  username: config.db.master.username,
  password: config.db.master.password,
  database: config.db.master.database,
  logging: true,
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/core/database/migration_seeder_setup/migrations/*.js'],
  seeds: [InitSeeder],
  extra: {
    connectionLimit: Number(config.db.db_pool_max),
    waitForConnections: true,
    connectTimeout: Number(config.db.db_connection_timeout),
  },
};

const dataSource = new DataSource(dataSourceOptions);

export default dataSource;
