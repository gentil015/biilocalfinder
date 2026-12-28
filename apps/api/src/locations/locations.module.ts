import { Module } from '@nestjs/common';
import { LocationsController } from './locations.controller';
import { RwandaPlacesProvider } from './providers/rwanda-places.provider';
import { MapboxProvider } from './providers/mapbox.provider';
import { MAP_PROVIDER } from './map-provider.interface';

export { MAP_PROVIDER } from './map-provider.interface';

@Module({
  controllers: [LocationsController],
  providers: [
    {
      provide: MAP_PROVIDER,
      useFactory: () => {
        const hasKey = !!process.env.MAP_PROVIDER_KEY;
        if (hasKey && process.env.MAP_PROVIDER === 'mapbox') return new MapboxProvider();
        // Without a key we use our own list of places in Rwanda.
        return new RwandaPlacesProvider();
      },
    },
  ],
  exports: [MAP_PROVIDER],
})
export class LocationsModule {}
