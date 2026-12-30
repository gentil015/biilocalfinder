import { BadRequestException, ConflictException } from '@nestjs/common';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter fault reports', () => {
  const faults = { recordLater: jest.fn() };
  const run = (error: unknown) => {
    const response = { getHeader: () => undefined, status: jest.fn().mockReturnThis(), json: jest.fn() };
    const request = { method: 'GET', url: '/api/users/7?q=x', path: '/api/users/7', route: { path: '/api/users/:id' } };
    const http = { getResponse: () => response, getRequest: () => request };
    const filter = new HttpExceptionFilter(faults as any);
    jest.spyOn((filter as any).logger, 'error').mockImplementation(() => undefined);
    jest.spyOn((filter as any).logger, 'warn').mockImplementation(() => undefined);
    filter.catch(error, { switchToHttp: () => http } as any);
    return response;
  };
  beforeEach(() => faults.recordLater.mockClear());

  it('reports what we broke, without the words of a database error', () => {
    const error = Object.assign(new Error('Invalid create({ name: "Aline Uwase" })'), { name: 'PrismaClientKnownRequestError', code: 'P2021' });
    expect(run(error).status).toHaveBeenCalledWith(500);
    const [report] = faults.recordLater.mock.calls[0];
    expect(report).toMatchObject({ source: 'API', message: 'PrismaClientKnownRequestError P2021', page: 'GET /api/users/:id' });
    expect(JSON.stringify(report)).not.toContain('Aline');
  });

  it('tells the client which step comes next, and nothing more', () => {
    const response = run(new ConflictException({ message: 'Link it', code: 'GOOGLE_LINK_REQUIRED', email: 'a@b.rw', userId: 'u1' }));
    const [body] = response.json.mock.calls[0];
    expect(body).toMatchObject({ message: 'Link it', code: 'GOOGLE_LINK_REQUIRED', email: 'a@b.rw' });
    expect(body).not.toHaveProperty('userId');
  });

  it('does not report a mistake of the visitor', () => {
    run(new BadRequestException('Write your name'));
    expect(faults.recordLater).not.toHaveBeenCalled();
  });
});
