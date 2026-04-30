import YahooFinance from 'yahoo-finance2';
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });
import chalk from 'chalk';
import { readFileSync, writeFileSync, existsSync } from 'fs';

const FILE = 'positions.json';

function loadPositions() {
  if (!existsSync(FILE)) return [];
  try {
    return JSON.parse(readFileSync(FILE, 'utf8'));
  } catch {
    return [];
  }
}

function savePositions(positions) {
  writeFileSync(FILE, JSON.stringify(positions, null, 2));
}

export async function addPosition(ticker, entry, stop, target) {
  const positions = loadPositions();

  const existing = positions.find(p => p.ticker.toUpperCase() === ticker.toUpperCase());
  if (existing) {
    console.log(chalk.yellow(`  ${ticker} already in positions. Remove it first to re-add.`));
    return;
  }

  const position = {
    ticker: ticker.toUpperCase(),
    entry: parseFloat(entry),
    stop: parseFloat(stop),
    target: parseFloat(target),
    dateAdded: new Date().toISOString(),
  };

  positions.push(position);
  savePositions(positions);

  console.log(
    chalk.green.bold(`\n  + Position added: ${position.ticker}`) +
    chalk.dim(`  entry $${position.entry}  |  stop $${position.stop}  |  target $${position.target}`)
  );
}

export async function showPositions() {
  const positions = loadPositions();

  if (positions.length === 0) {
    console.log(chalk.yellow('\n  No open positions.'));
    console.log(chalk.dim('  Add one with: addPosition("TSLA", 180, 170, 200)\n'));
    return;
  }

  const rows = [];
  let totalPnL = 0;
  let fetchErrors = 0;

  for (const pos of positions) {
    try {
      const quote = await yahooFinance.quote(pos.ticker);
      const current = quote.regularMarketPrice;
      const pctChange = ((current - pos.entry) / pos.entry) * 100;
      const stopHit = current <= pos.stop;
      const targetHit = current >= pos.target;
      const nearStop = !stopHit && ((current - pos.stop) / pos.entry) * 100 <= 2;
      const distToStop = ((current - pos.stop) / pos.stop) * 100;

      totalPnL += pctChange;
      rows.push({ ...pos, current, pctChange, stopHit, targetHit, nearStop, distToStop });
    } catch (err) {
      console.log(chalk.red(`  ${pos.ticker}: fetch failed — ${err.message}`));
      fetchErrors++;
      rows.push({ ...pos, current: null, pctChange: null, stopHit: false, targetHit: false, nearStop: false, distToStop: null });
    }
  }

  printPositionsTable(rows);

  const avgPnL = (totalPnL / (positions.length - fetchErrors)).toFixed(2);
  const pnlColor = totalPnL >= 0 ? chalk.green.bold : chalk.red.bold;
  console.log(
    chalk.dim('─'.repeat(72)) +
    `\n  ${chalk.bold('Total positions:')} ${positions.length}` +
    `   ${chalk.bold('Avg P&L:')} ${pnlColor(avgPnL + '%')}\n`
  );
}

export async function removePosition(ticker) {
  const positions = loadPositions();
  const upper = ticker.toUpperCase();
  const idx = positions.findIndex(p => p.ticker === upper);

  if (idx === -1) {
    console.log(chalk.yellow(`  ${upper} not found in positions.`));
    return;
  }

  positions.splice(idx, 1);
  savePositions(positions);
  console.log(chalk.red(`  - Removed position: ${upper}`));
}

const ANSI_RE = /\x1B\[[0-9;]*m/g;
const visLen = s => s.replace(ANSI_RE, '').length;
const padRight = (s, w) => s + ' '.repeat(Math.max(0, w - visLen(s)));

function printPositionsTable(rows) {
  const COLS =  [7,  8,      9,      8,     8,      8,      16,     12];
  const HEADS = ['TICKER','ENTRY','CURRENT','P&L %','STOP','TARGET','STATUS','ADDED'];
  const header = HEADS.map((h, i) => h.padEnd(COLS[i])).join('');
  console.log('\n' + chalk.bold.underline(header));

  for (const r of rows) {
    if (r.current === null) {
      console.log(chalk.dim(padRight(r.ticker, COLS[0]) + padRight('—', COLS[1]) + 'fetch err'));
      continue;
    }

    const pnlStr = r.pctChange >= 0
      ? chalk.green(`+${r.pctChange.toFixed(2)}%`)
      : chalk.red(`${r.pctChange.toFixed(2)}%`);

    let status;
    if (r.targetHit)     status = chalk.green.bold('🎯 TARGET HIT');
    else if (r.stopHit)  status = chalk.red.bold('⚠️  STOP HIT');
    else if (r.nearStop) status = chalk.yellow('NEAR STOP');
    else                 status = chalk.dim('OPEN');

    const currentStr = r.stopHit
      ? chalk.red(`$${r.current.toFixed(2)}`)
      : r.targetHit
      ? chalk.green(`$${r.current.toFixed(2)}`)
      : `$${r.current.toFixed(2)}`;

    const cells = [
      chalk.bold(r.ticker),
      `$${r.entry.toFixed(2)}`,
      currentStr,
      pnlStr,
      `$${r.stop.toFixed(2)}`,
      `$${r.target.toFixed(2)}`,
      status,
      chalk.dim(r.dateAdded.slice(0, 10)),
    ];

    console.log(cells.map((c, i) => padRight(c, COLS[i])).join(''));
  }
}
