import chalk from 'chalk';
import { scanStocks } from './scanner.js';
import { addPosition, showPositions, removePosition } from './positions.js';

function printBanner() {
  console.log(chalk.cyan.bold('\n╔═══════════════════════════════╗'));
  console.log(chalk.cyan.bold('║') + chalk.yellow.bold('       ⚡ AlphaEdge v1.0       ') + chalk.cyan.bold('║'));
  console.log(chalk.cyan.bold('║') + chalk.dim('   Elite Momentum Trade Agent  ') + chalk.cyan.bold('║'));
  console.log(chalk.cyan.bold('╚═══════════════════════════════╝') + '\n');
}

function printHelp() {
  console.log(chalk.bold('  Available commands:\n'));

  const cmds = [
    ['scan', '<TICKER...>', 'Score and rank stocks by momentum'],
    ['positions', '', 'Show all open positions with live P&L'],
    ['add', '<TICKER> <ENTRY> <STOP> <TARGET>', 'Add a new position'],
    ['remove', '<TICKER>', 'Remove a position by ticker'],
  ];

  for (const [cmd, args, desc] of cmds) {
    console.log(
      '  ' + chalk.green.bold(cmd.padEnd(10)) +
      chalk.dim((args + '  ').padEnd(36)) +
      chalk.white(desc)
    );
  }

  console.log(chalk.dim('\n  Examples:'));
  console.log(chalk.dim('    node trader.js scan SHOP.TO CNQ.TO TD.TO AAPL NVDA'));
  console.log(chalk.dim('    node trader.js add SHOP.TO 92.50 87.00 105.00'));
  console.log(chalk.dim('    node trader.js positions'));
  console.log(chalk.dim('    node trader.js remove SHOP.TO\n'));
}

try {
  printBanner();

  const args = process.argv.slice(2);
  const command = args[0]?.toLowerCase();

  switch (command) {
    case 'scan': {
      const tickers = args.slice(1).map(t => t.toUpperCase());
      if (tickers.length === 0) {
        console.log(chalk.yellow('  Provide at least one ticker. Example: node trader.js scan AAPL NVDA\n'));
        process.exit(1);
      }
      console.log(chalk.dim(`  Scanning ${tickers.join(', ')}...\n`));
      await scanStocks(tickers);
      break;
    }

    case 'positions': {
      await showPositions();
      break;
    }

    case 'add': {
      const [, ticker, entry, stop, target] = args;
      if (!ticker || !entry || !stop || !target) {
        console.log(chalk.yellow('  Usage: node trader.js add <TICKER> <ENTRY> <STOP> <TARGET>\n'));
        process.exit(1);
      }
      await addPosition(ticker.toUpperCase(), entry, stop, target);
      break;
    }

    case 'remove': {
      const ticker = args[1];
      if (!ticker) {
        console.log(chalk.yellow('  Usage: node trader.js remove <TICKER>\n'));
        process.exit(1);
      }
      await removePosition(ticker.toUpperCase());
      break;
    }

    default: {
      if (command) {
        console.log(chalk.red(`  Unknown command: "${command}"\n`));
      }
      printHelp();
      break;
    }
  }
} catch (err) {
  console.log(chalk.red.bold('\n  Error: ') + chalk.red(err.message));
  console.log(chalk.dim('  Run without arguments to see available commands.\n'));
  process.exit(1);
}
