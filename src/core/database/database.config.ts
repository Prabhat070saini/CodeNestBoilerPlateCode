import { DataSourceOptions } from 'typeorm';
import { config } from '../../config/config';
import { Injectable } from '@nestjs/common';

@Injectable()
export class DatabaseConfig {
  constructor() {}

  get databaseConfig(): DataSourceOptions {
    try {
      return {
        type: config.db.dialect,
        replication: {
          master: {
            host: config.db.master.host,
            port: config.db.master.port,
            username: config.db.master.username,
            password: config.db.master.password,
            database: config.db.master.database,
          },

          slaves: [
            {
              host: config.db.slave.host,
              port: config.db.slave.port,
              username: config.db.slave.username,
              password: config.db.slave.password,
              database: config.db.slave.database,
            },
          ],
        },
        synchronize: false,
        logging: config.db.logging,
        entities: [__dirname + '/../../**/*.entity{.ts,.js}'],
        extra: {
          connectionLimit: Number(config.db.db_pool_max), // max connections
          min: Number(config.db.db_pool_min), // min connections
          waitForConnections: true, // wait for connections
          connectTimeout: Number(config.db.db_connection_timeout), // connection timeout
          maxIdleTime: Number(config.db.db_connection_idle_timeout), // max idle time
        },
      } as DataSourceOptions;
    } catch (error) {
      /* eslint-disable */
      console.error(
        '[MySQL Database connection] Trouble connecting to the database:',
        error,
      );
      throw error;
    }
  }
}
