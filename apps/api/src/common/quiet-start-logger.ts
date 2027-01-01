import { ConsoleLogger } from '@nestjs/common';

/** Parts of the framework that write one line for each address and module. */
const START_LINES = new Set(['InstanceLoader', 'RoutesResolver', 'RouterExplorer', 'WebSocketsController']);

/**
 * For the live API, which starts many times a day: about 590 lines each time,
 * that nobody reads and that push real messages out of the short log history.
 * Our own messages, warnings and errors stay.
 */
export class QuietStartLogger extends ConsoleLogger {
  log(message: any, ...rest: any[]) {
    if (!START_LINES.has(rest[rest.length - 1])) super.log(message, ...rest);
  }
}
