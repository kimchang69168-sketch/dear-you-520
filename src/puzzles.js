// Each displayed problem can change, but the three digits are fixed.
const targets = [5, 2, 0];
const originalSums = ['3 + 2', '6 − 4', '7 − 7'];

// Only parse arithmetic. Fractions keep decimal and division checks exact.
function readSum(expression, target) {
  if (typeof expression !== 'string' || expression.length > 36)
    throw Error('Use up to 36 characters.');
  const text = expression.trim().replace(/[xX*]/g, '×').replaceAll('/', '÷').replaceAll('-', '−');
  const tokens = text.match(/(?:\d+(?:\.\d+)?|\.\d+)|[^\s]/gu) || [];
  let pos = 0;
  const invalid = () => {
    throw Error('Use numbers, +, −, ×, ÷ and parentheses.');
  };
  function value() {
    const token = tokens[pos++];
    if (token === '(') {
      const result = addition();
      if (tokens[pos++] !== ')') invalid();
      return result;
    }
    if (token === '−' || token === '+') {
      const [n, d] = value();
      return [token === '−' ? -n : n, d];
    }
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token)) invalid();
    return [BigInt(token.replace('.', '')), 10n ** BigInt(token.split('.')[1]?.length || 0)];
  }
  function product() {
    let [n, d] = value();
    while (tokens[pos] === '×' || tokens[pos] === '÷') {
      const op = tokens[pos++];
      const [a, b] = value();
      if (op === '÷' && a === 0n) throw Error('You can’t divide by zero.');
      n *= op === '×' ? a : b;
      d *= op === '×' ? b : a;
    }
    return [n, d];
  }
  function addition() {
    let [n, d] = product();
    while (tokens[pos] === '+' || tokens[pos] === '−') {
      const op = tokens[pos++];
      const [a, b] = product();
      n = n * b + (op === '+' ? a * d : -a * d);
      d *= b;
    }
    return [n, d];
  }
  const [n, d] = addition();
  if (pos !== tokens.length) invalid();
  if (!tokens.some((t, i) => i && /[0-9)]$/.test(tokens[i - 1]) && /^[+−×÷]$/.test(t))) {
    throw Error('Give them a calculation to solve.');
  }
  if (n !== BigInt(target) * d) throw Error('This one needs to equal ' + target + '.');
  return text;
}
