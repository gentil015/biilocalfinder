import { BadRequestException } from '@nestjs/common';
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

  it('does not report a mistake of the visitor', () => {
    run(new BadRequestException('Write your name'));
    expect(faults.recordLater).not.toHaveBeenCalled();
  });
});
