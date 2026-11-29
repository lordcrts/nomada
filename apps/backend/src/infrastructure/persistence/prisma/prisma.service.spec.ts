import { PrismaService } from './prisma.service';
import { AppConfig } from '../../config/app-config';

describe('PrismaService', () => {
  const service = new PrismaService({ databaseUrl: 'postgresql://u:p@localhost:5432/db' } as AppConfig);

  it('connects on module init and disconnects on destroy', async () => {
    const connect = jest.spyOn(service, '$connect').mockResolvedValue(undefined);
    const disconnect = jest.spyOn(service, '$disconnect').mockResolvedValue(undefined);

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
