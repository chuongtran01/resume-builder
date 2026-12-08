/**
 * Logging utility for CLI and API usage
 * Supports different log levels and color output for terminal
 */

import chalk from 'chalk';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

interface LoggerConfig {
  level: LogLevel;
  verbose: boolean;
  useColors: boolean;
}

class Logger {
  private config: LoggerConfig = {
    level: LogLevel.INFO,
    verbose: false,
    useColors: true,
  };

  setLevel(level: LogLevel): void {
    this.config.level = level;
  }

  setVerbose(verbose: boolean): void {
    this.config.verbose = verbose;
  }

  isVerbose(): boolean {
    return this.config.verbose;
  }

  setUseColors(useColors: boolean): void {
    this.config.useColors = useColors;
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.config.level;
  }

  private formatMessage(message: string, colorFn: (str: string) => string): string {
    return this.config.useColors ? colorFn(message) : message;
  }

  debug(message: string, ...args: unknown[]): void {
    if (this.shouldLog(LogLevel.DEBUG) && this.config.verbose) {
      const formatted = this.formatMessage(`[DEBUG] ${message}`, chalk.gray);
      // eslint-disable-next-line no-console
      console.log(formatted, ...args);
    }
  }

  info(message: string, ...args: unknown[]): void {
    if (this.shouldLog(LogLevel.INFO)) {
      const formatted = this.formatMessage(message, chalk.blue);
      // eslint-disable-next-line no-console
      console.log(formatted, ...args);
    }
  }

  warn(message: string, ...args: unknown[]): void {
    if (this.shouldLog(LogLevel.WARN)) {
      const formatted = this.formatMessage(`[WARN] ${message}`, chalk.yellow);
      console.warn(formatted, ...args);
    }
  }

  error(message: string, ...args: unknown[]): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      const formatted = this.formatMessage(`[ERROR] ${message}`, chalk.red);
      console.error(formatted, ...args);
    }
  }

  success(message: string, ...args: unknown[]): void {
    if (this.shouldLog(LogLevel.INFO)) {
      const formatted = this.formatMessage(message, chalk.green);
      // eslint-disable-next-line no-console
      console.log(formatted, ...args);
    }
  }
}

export const logger = new Logger();

export function createLogger(): Logger {
  return new Logger();
}
