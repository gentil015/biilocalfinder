import { sameWork } from './general-service';

describe('sameWork', () => {
  it('keeps what was asked and adds the services for the same work once', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 'general' }, { id: 'leak' }]);
    expect(await sameWork({ service: { findMany } }, ['leak'])).toEqual(['leak', 'general']);
  });

  it('asks nothing for a provider without services', async () => {
    const findMany = jest.fn();
    expect(await sameWork({ service: { findMany } }, [])).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });
});
