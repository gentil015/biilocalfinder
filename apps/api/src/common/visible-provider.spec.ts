import { publicProviderFields } from './visible-provider';

it('never gives a client the number, legal details or exact place of a provider', () => {
  const provider = {
    id: 'p1',
    businessName: 'Keza Paint',
    phone: '+250788000002',
    registrationNumber: '12345',
    representativeName: 'Keza',
    location: { id: 'l1', label: 'Remera', city: 'Kigali', country: 'RW', addressLine: 'KG 11 Ave 5', latitude: -1.95361, longitude: 30.09271 } as any,
  };
  expect(publicProviderFields(provider)).toEqual({
    id: 'p1',
    businessName: 'Keza Paint',
    location: { id: 'l1', label: 'Remera', city: 'Kigali', country: 'RW', latitude: -1.95, longitude: 30.09 },
  });
  expect(publicProviderFields({ ...provider, location: null }).location).toBeNull();
});
