import { QuietStartLogger } from './quiet-start-logger';

it('leaves out the start lines of the framework and nothing else', () => {
  const write = jest.spyOn(process.stdout, 'write').mockReturnValue(true);
  const fail = jest.spyOn(process.stderr, 'write').mockReturnValue(true);
  const logger = new QuietStartLogger();
  logger.log('Mapped {/api/x, GET} route', 'RouterExplorer');
  logger.log('XModule dependencies initialized', 'InstanceLoader');
  expect(write).not.toHaveBeenCalled();
  logger.log('3 reminders sent', 'RemindersProcessor');
  logger.log('no context');
  logger.warn('slow', 'RouterExplorer');
  logger.error('broken', 'stack', 'RouterExplorer');
  const written = [...write.mock.calls, ...fail.mock.calls].map(([text]) => String(text)).join('');
  write.mockRestore();
  fail.mockRestore();
  for (const text of ['3 reminders sent', 'no context', 'slow', 'broken']) expect(written).toContain(text);
});
