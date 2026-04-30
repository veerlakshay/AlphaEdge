import YahooFinance from 'yahoo-finance2';
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });
import chalk from 'chalk';
import { writeFileSync } from 'fs';

const ANSI_RE = /\x1B\[[0-9;]*m/g;
const visLen = s => s.replace(ANSI_RE, '').length;
const padRight = (s, w) => s + ' '.repeat(Math.max(0, w - visLen(s)));

function calcEMA(prices, period) {
  const k = 2 / (period + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(prices, period = 14) {
  if (prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export async function scanStocks(tickers) {
  const results = [];

  for (const ticker of tickers) {
    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 45);

      const [quote, history] = await Promise.all([
        yahooFinance.quote(ticker),
        yahooFinance.chart(ticker, {
          period1: startDate.toISOString().split('T')[0],
          period2: endDate.toISOString().split('T')[0],
          interval: '1d',
        }),
      ]);

      const bars = history?.quotes ?? [];

      if (bars.length < 15) {
        console.log(chalk.yellow(`  ${ticker}: insufficient history, skipping`));
        continue;
      }

      const sorted = bars
        .filter(d => d.close !== null)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

      const closes = sorted.map(d => d.close);
      const volumes = sorted.map(d => d.volume ?? 0);

      const currentPrice = quote.regularMarketPrice;
      const rsi = calcRSI(closes, 14);
      const ema9 = calcEMA(closes.slice(-9), 9);
      const todayVolume = quote.regularMarketVolume;
      const avg10Volume = volumes.slice(-10).reduce((a, b) => a + b, 0) / 10;
      const volumeRatio = avg10Volume > 0 ? todayVolume / avg10Volume : 0;

      let score = 0;
      const aboveEMA = currentPrice > ema9;
      const rsiInRange = rsi !== null && rsi >= 50 && rsi <= 70;
      const volumeSurge = volumeRatio >= 2;
      const priceInRange = currentPrice >= 5 && currentPrice <= 50;

      if (aboveEMA) score++;
      if (rsiInRange) score++;
      if (volumeSurge) score++;
      if (priceInRange) score++;

      const recommendation = score >= 3 ? 'BUY' : score === 2 ? 'WATCH' : 'SKIP';

      results.push({
        ticker,
        price: currentPrice,
        rsi: rsi !== null ? parseFloat(rsi.toFixed(2)) : null,
        ema9: parseFloat(ema9.toFixed(2)),
        aboveEMA,
        volumeRatio: parseFloat(volumeRatio.toFixed(2)),
        score,
        recommendation,
      });
    } catch (err) {
      console.log(chalk.red(`  ${ticker}: error — ${err.message}`));
    }
  }

  results.sort((a, b) => b.score - a.score);
  printTable(results);
  printSummary(results, tickers.length);

  const output = { timestamp: new Date().toISOString(), results };
  writeFileSync('watchlist.json', JSON.stringify(output, null, 2));
  console.log(chalk.dim(`Saved to watchlist.json`));

  return results;
}

function printSummary(results, total) {
  const buy   = results.filter(r => r.recommendation === 'BUY').length;
  const watch = results.filter(r => r.recommendation === 'WATCH').length;
  const skip  = results.filter(r => r.recommendation === 'SKIP').length;

  console.log(
    `\n📊 Scanned ${chalk.bold(total)} stocks — ` +
    chalk.green.bold(`${buy} BUY`) + '  ' +
    chalk.yellow(`${watch} WATCH`) + '  ' +
    chalk.dim(`${skip} SKIP`) + '\n'
  );
}

function printTable(results) {
  const recColor = r =>
    r === 'BUY'   ? chalk.green.bold(r) :
    r === 'WATCH' ? chalk.yellow(r) :
    chalk.dim(r);

  const scoreColor = s =>
    s >= 3 ? chalk.green.bold(String(s)) :
    s === 2 ? chalk.yellow(String(s)) :
    chalk.dim(String(s));

  const emaStr = v => v ? chalk.green('above') : chalk.red('below');
  const volStr = v => v >= 2 ? chalk.green(`${v}x`) : chalk.dim(`${v}x`);
  const rsiStr = r => {
    if (r === null) return chalk.dim('N/A');
    if (r >= 50 && r <= 70) return chalk.green(r.toFixed(1));
    if (r > 70) return chalk.red(r.toFixed(1));
    return chalk.dim(r.toFixed(1));
  };

  const COLS = [8, 10, 8, 7, 11, 7, 6];
  const HEADS = ['TICKER', 'PRICE', 'RSI', 'EMA9', 'VOL RATIO', 'SCORE', 'REC'];
  const header = HEADS.map((h, i) => h.padEnd(COLS[i])).join('');
  console.log('\n' + chalk.bold.underline(header));

  for (const r of results) {
    const cells = [
      chalk.bold(r.ticker),
      `$${r.price.toFixed(2)}`,
      rsiStr(r.rsi),
      emaStr(r.aboveEMA),
      volStr(r.volumeRatio),
      scoreColor(r.score),
      recColor(r.recommendation),
    ];
    const row = cells.map((c, i) => padRight(c, COLS[i])).join('');
    console.log(row);
  }
}
