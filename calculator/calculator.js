// ===== ТОЧНЫЕ ОБЫКНОВЕННЫЕ ДРОБИ (BigInt) =====
function bigAbs(n) {
    return n < 0n ? -n : n;
}

function bigGcd(a, b) {
    a = bigAbs(a);
    b = bigAbs(b);
    while (b !== 0n) {
        const t = b;
        b = a % b;
        a = t;
    }
    return a;
}

function bigLcm(a, b) {
    if (a === 0n || b === 0n) return 0n;
    return bigAbs(a * b) / bigGcd(a, b);
}

class Frac {
    constructor(n, d = 1n) {
        n = BigInt(n);
        d = BigInt(d);
        if (d === 0n) throw new Error("Деление на ноль");
        if (d < 0n) {
            n = -n;
            d = -d;
        }
        const g = bigGcd(n, d);
        this.n = n / g;
        this.d = d / g;
    }

    static fromNumberString(str) {
        if (!str.includes(".")) {
            return new Frac(BigInt(str), 1n);
        }
        const [intPart, fracPart] = str.split(".");
        const scale = 10n ** BigInt(fracPart.length);
        const sign = intPart.startsWith("-") ? -1n : 1n;
        const absInt = bigAbs(BigInt(intPart || "0"));
        const num = sign * (absInt * scale + BigInt(fracPart || "0"));
        return new Frac(num, scale);
    }

    add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
    div(o) {
        if (o.n === 0n) throw new Error("Деление на ноль");
        return new Frac(this.n * o.d, this.d * o.n);
    }
    neg() { return new Frac(-this.n, this.d); }
    isZero() { return this.n === 0n; }
    isOne() { return this.n === 1n && this.d === 1n; }
    isInt() { return this.d === 1n; }
    toNumber() { return Number(this.n) / Number(this.d); }

    toString(showMixed = false) {
        if (this.d === 1n) return this.n.toString();
        const base = `${this.n}/${this.d}`;
        if (showMixed && bigAbs(this.n) > this.d) {
            const sign = this.n < 0n ? "-" : "";
            const absN = bigAbs(this.n);
            const whole = absN / this.d;
            const rem = absN % this.d;
            return `${base} (${sign}${whole} ${rem}/${this.d})`;
        }
        return base;
    }
}

// ===== ФОРМАТИРОВАНИЕ СТЕПЕНЕЙ =====
const SUPERSCRIPT_MAP = {
    "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
    "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-"
};

const TO_SUPERSCRIPT = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻"
};

function toSuperscript(num) {
    return String(num).split("").map(ch => TO_SUPERSCRIPT[ch] || ch).join("");
}

// ===== УПРОЩЕНИЕ КВАДРАТНЫХ И КУБИЧЕСКИХ КОРНЕЙ =====
function simplifyIntSqrt(m) {
    m = BigInt(m);
    if (m < 0n) throw new Error("Корень из отрицательного числа");
    if (m === 0n) return { coeff: 0n, rad: 1n };

    let coeff = 1n;
    let rad = m;

    while (rad % 4n === 0n) {
        coeff *= 2n;
        rad /= 4n;
    }

    let d = 3n;
    while (d * d <= rad) {
        const sq = d * d;
        while (rad % sq === 0n) {
            coeff *= d;
            rad /= sq;
        }
        d += 2n;
    }
    return { coeff, rad };
}

function simplifyIntCbrt(m) {
    m = BigInt(m);
    if (m === 0n) return { coeff: 0n, rad: 1n };
    const sign = m < 0n ? -1n : 1n;
    let rad = bigAbs(m);
    let coeff = 1n;

    while (rad % 8n === 0n) {
        coeff *= 2n;
        rad /= 8n;
    }

    let d = 3n;
    while (d * d * d <= rad) {
        const cube = d * d * d;
        while (rad % cube === 0n) {
            coeff *= d;
            rad /= cube;
        }
        d += 2n;
    }
    return { coeff: sign * coeff, rad };
}

// ===== МНОГОЧЛЕНЫ ОТ НЕСКОЛЬКИХ ПЕРЕМЕННЫХ =====
const SQRT_PREFIX = "__sqrt_";

function parseKey(key) {
    if (!key) return [];
    return key.split("*").map(part => {
        const [v, e] = part.split("^");
        return [v, Number(e)];
    });
}

function buildKey(entries) {
    const map = new Map();
    for (const [v, e] of entries) {
        if (e !== 0) map.set(v, (map.get(v) || 0) + e);
    }
    const sorted = [...map.entries()]
        .filter(([, e]) => e !== 0)
        .sort(([a], [b]) => {
            const aSqrt = a.startsWith(SQRT_PREFIX);
            const bSqrt = b.startsWith(SQRT_PREFIX);
            if (aSqrt !== bSqrt) return aSqrt ? 1 : -1;
            return a.localeCompare(b);
        });
    return sorted.map(([v, e]) => `${v}^${e}`).join("*");
}

class Poly {
    constructor(terms = new Map()) {
        this.terms = new Map();
        for (const [k, c] of terms.entries()) {
            if (!c.isZero()) this.terms.set(k, c);
        }
    }

    static zero() { return new Poly(); }
    static const(frac) { return frac.isZero() ? new Poly() : new Poly(new Map([["", frac]])); }
    static var(name) { return new Poly(new Map([[`${name}^1`, new Frac(1n)]])); }

    add(o) {
        const res = new Map(this.terms);
        for (const [k, c] of o.terms.entries()) {
            const next = (res.get(k) || new Frac(0n)).add(c);
            if (next.isZero()) res.delete(k);
            else res.set(k, next);
        }
        return new Poly(res);
    }

    sub(o) {
        return this.add(o.neg());
    }

    neg() {
        const res = new Map();
        for (const [k, c] of this.terms.entries()) res.set(k, c.neg());
        return new Poly(res);
    }

    mul(o) {
        const res = new Map();
        for (const [k1, c1] of this.terms.entries()) {
            const e1 = parseKey(k1);
            for (const [k2, c2] of o.terms.entries()) {
                const e2 = parseKey(k2);
                const combined = new Map();
                for (const [v, e] of [...e1, ...e2]) {
                    combined.set(v, (combined.get(v) || 0) + e);
                }

                let extraFactor = new Frac(1n);
                const cleanEntries = [];
                for (const [v, e] of combined.entries()) {
                    if (v.startsWith(SQRT_PREFIX)) {
                        const rad = BigInt(v.slice(SQRT_PREFIX.length));
                        const pairs = BigInt(Math.floor(e / 2));
                        const rem = e % 2;
                        if (pairs > 0n) extraFactor = extraFactor.mul(new Frac(rad ** pairs));
                        if (rem === 1) cleanEntries.push([v, 1]);
                    } else if (e !== 0) {
                        cleanEntries.push([v, e]);
                    }
                }

                const key = buildKey(cleanEntries);
                const coeff = c1.mul(c2).mul(extraFactor);
                const next = (res.get(key) || new Frac(0n)).add(coeff);
                if (next.isZero()) res.delete(key);
                else res.set(key, next);
            }
        }
        return new Poly(res);
    }

    pow(exp) {
        if (!Number.isInteger(exp) || exp < 0) {
            throw new Error("Степень многочлена должна быть целым неотрицательным числом");
        }
        let result = Poly.const(new Frac(1n));
        let base = this;
        let e = exp;
        while (e > 0) {
            if (e % 2 === 1) result = result.mul(base);
            base = base.mul(base);
            e = Math.floor(e / 2);
        }
        return result;
    }

    isZero() { return this.terms.size === 0; }

    isConstant() {
        if (this.terms.size === 0) return true;
        return this.terms.size === 1 && this.terms.has("");
    }

    constValue() {
        return this.terms.get("") || new Frac(0n);
    }

    getVars() {
        const set = new Set();
        for (const k of this.terms.keys()) {
            for (const [v] of parseKey(k)) {
                if (!v.startsWith(SQRT_PREFIX)) set.add(v);
            }
        }
        return [...set].sort();
    }

    degree(varName) {
        let maxDeg = 0;
        for (const k of this.terms.keys()) {
            for (const [v, e] of parseKey(k)) {
                if (v === varName && e > maxDeg) maxDeg = e;
            }
        }
        return maxDeg;
    }

    evalAt(varName, valFrac) {
        let res = Poly.zero();
        for (const [k, c] of this.terms.entries()) {
            let factor = c;
            const rest = [];
            for (const [v, e] of parseKey(k)) {
                if (v === varName) {
                    const p = valFrac.n ** BigInt(e);
                    const q = valFrac.d ** BigInt(e);
                    factor = factor.mul(new Frac(p, q));
                } else {
                    rest.push([v, e]);
                }
            }
            res = res.add(new Poly(new Map([[buildKey(rest), factor]])));
        }
        return res;
    }

    toString() {
        if (this.isZero()) return "0";

        const entries = [...this.terms.entries()].sort(([k1], [k2]) => {
            const p1 = parseKey(k1);
            const p2 = parseKey(k2);
            const deg1 = p1.reduce((s, [v, e]) => s + (v.startsWith(SQRT_PREFIX) ? 0 : e), 0);
            const deg2 = p2.reduce((s, [v, e]) => s + (v.startsWith(SQRT_PREFIX) ? 0 : e), 0);
            if (deg1 !== deg2) return deg2 - deg1;
            return k1.localeCompare(k2);
        });

        let out = "";
        entries.forEach(([key, coeff], idx) => {
            const isNeg = coeff.n < 0n;
            const absC = isNeg ? coeff.neg() : coeff;
            const sign = idx === 0 ? (isNeg ? "-" : "") : (isNeg ? " - " : " + ");

            const factors = parseKey(key);
            const mono = factors.map(([v, e]) => {
                if (v.startsWith(SQRT_PREFIX)) {
                    return `√${v.slice(SQRT_PREFIX.length)}`;
                }
                return e === 1 ? v : `${v}${toSuperscript(e)}`;
            }).join("");

            let termStr = "";
            if (!mono) {
                termStr = absC.toString(false);
            } else if (absC.isOne()) {
                termStr = mono;
            } else if (absC.d === 1n) {
                termStr = `${absC.n}${mono}`;
            } else if (absC.n === 1n) {
                termStr = `${mono}/${absC.d}`;
            } else {
                termStr = `${absC.n}${mono}/${absC.d}`;
            }

            out += sign + termStr;
        });

        return out;
    }
}

// ===== РАЦИОНАЛЬНЫЕ ВЫРАЖЕНИЯ (ЧИСЛИТЕЛЬ / ЗНАМЕНАТЕЛЬ) =====
class RatExpr {
    constructor(num, den = Poly.const(new Frac(1n))) {
        if (den.isZero()) throw new Error("Деление на ноль");
        if (den.isConstant()) {
            const c = den.constValue();
            this.num = num.mul(Poly.const(new Frac(c.d, c.n)));
            this.den = Poly.const(new Frac(1n));
        } else {
            this.num = num;
            this.den = den;
        }
    }

    static fromPoly(p) { return new RatExpr(p, Poly.const(new Frac(1n))); }

    add(o) {
        if (this.den.isConstant() && o.den.isConstant()) {
            return new RatExpr(this.num.add(o.num));
        }
        return new RatExpr(this.num.mul(o.den).add(o.num.mul(this.den)), this.den.mul(o.den));
    }

    sub(o) {
        return this.add(o.neg());
    }

    neg() {
        return new RatExpr(this.num.neg(), this.den);
    }

    mul(o) {
        return new RatExpr(this.num.mul(o.num), this.den.mul(o.den));
    }

    div(o) {
        if (o.num.isZero()) throw new Error("Деление на ноль");
        return new RatExpr(this.num.mul(o.den), this.den.mul(o.num));
    }

    pow(exp) {
        if (!Number.isInteger(exp)) throw new Error("Степень должна быть целым числом");
        if (exp >= 0) return new RatExpr(this.num.pow(exp), this.den.pow(exp));
        if (this.num.isZero()) throw new Error("Деление на ноль при отрицательной степени");
        return new RatExpr(this.den.pow(-exp), this.num.pow(-exp));
    }

    toString() {
        if (this.den.isConstant()) return this.num.toString();
        const nStr = this.num.terms.size > 1 ? `(${this.num.toString()})` : this.num.toString();
        const dStr = this.den.terms.size > 1 ? `(${this.den.toString()})` : this.den.toString();
        return `${nStr} / ${dStr}`;
    }
}

// ===== ПОДГОТОВКА ВВОДА И ПАРСЕР =====
function cleanInput(text) {
    let s = text.trim();

    // Надстрочные степени (x², x³, x⁻²) -> x^2, x^3, x^-2
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (match) => {
        return "^" + [...match].map(ch => SUPERSCRIPT_MAP[ch]).join("");
    });

    for (const mulSign of ["•", "·", "∙", "×"]) {
        s = s.replaceAll(mulSign, "*");
    }
    s = s.replaceAll(":", "/").replaceAll("**", "^");
    s = s.replaceAll("−", "-").replaceAll("–", "-").replaceAll("—", "-");
    s = s.replaceAll("х", "x").replaceAll("Х", "X")
         .replaceAll("у", "y").replaceAll("У", "Y");

    // √9 -> sqrt(9), √x -> sqrt(x), ∛8 -> cbrt(8)
    s = s.replace(/√\s*([0-9]+(?:[.,][0-9]+)?|[a-zA-Z])/g, "sqrt($1)");
    s = s.replaceAll("√", "sqrt");
    s = s.replace(/∛\s*([0-9]+(?:[.,][0-9]+)?|[a-zA-Z])/g, "cbrt($1)");
    s = s.replaceAll("∛", "cbrt");

    // Десятичные с запятой (0,5 -> 0.5) и смешанные дроби (1 1/2 -> (1+1/2))
    s = s.replace(/(\d),(\d)/g, "$1.$2");
    s = s.replace(/(?<![\d/.])(\d+)\s+(\d+)\s*\/\s*(\d+)(?![\d/.])/g, "($1+$2/$3)");
    return s;
}

function tokenize(str) {
    const tokens = [];
    let i = 0;
    while (i < str.length) {
        const ch = str[i];
        if (/\s/.test(ch)) {
            i++;
            continue;
        }
        if (/\d/.test(ch) || (ch === "." && /\d/.test(str[i + 1] || ""))) {
            let num = "";
            while (i < str.length && /[\d.]/.test(str[i])) {
                num += str[i++];
            }
            tokens.push({ type: "NUM", value: num });
            continue;
        }
        if (/[a-zA-Z]/.test(ch)) {
            const word4 = str.slice(i, i + 4).toLowerCase();
            if ((word4 === "sqrt" || word4 === "cbrt") && !/[a-zA-Z]/.test(str[i + 4] || "")) {
                tokens.push({ type: "FUNC", value: word4 });
                i += 4;
            } else {
                tokens.push({ type: "IDENT", value: ch });
                i++;
            }
            continue;
        }
        if ("+-*/^()".includes(ch)) {
            tokens.push({ type: ch, value: ch });
            i++;
            continue;
        }
        throw new Error(`Неизвестный символ «${ch}»`);
    }
    return tokens;
}

function canStartOperand(tok) {
    return tok && (tok.type === "NUM" || tok.type === "IDENT" || tok.type === "(" || tok.type === "FUNC");
}

function parseExpression(str) {
    const tokens = tokenize(str);
    if (tokens.length === 0) throw new Error("Пустое выражение");
    let pos = 0;

    function peek() { return tokens[pos]; }
    function consume(expected) {
        const tok = tokens[pos];
        if (!tok || (expected && tok.type !== expected)) {
            throw new Error(expected ? `Ожидалось «${expected}»` : "Неожиданный конец выражения");
        }
        pos++;
        return tok;
    }

    function parseAddSub() {
        let left = parseMulDiv();
        while (peek() && (peek().type === "+" || peek().type === "-")) {
            const op = consume().type;
            const right = parseMulDiv();
            left = op === "+" ? left.add(right) : left.sub(right);
        }
        return left;
    }

    function parseMulDiv() {
        let left = parseUnary();
        while (peek()) {
            const t = peek();
            if (t.type === "*" || t.type === "/") {
                const op = consume().type;
                const right = parseUnary();
                left = op === "*" ? left.mul(right) : left.div(right);
            } else if (canStartOperand(t)) {
                const right = parseUnary();
                left = left.mul(right);
            } else {
                break;
            }
        }
        return left;
    }

    function parseUnary() {
        if (peek() && peek().type === "+") {
            consume();
            return parseUnary();
        }
        if (peek() && peek().type === "-") {
            consume();
            return parseUnary().neg();
        }
        return parsePower();
    }

    function parsePower() {
        const base = parsePrimary();
        if (peek() && peek().type === "^") {
            consume("^");
            const expExpr = parseUnary();
            if (!expExpr.den.isConstant() || !expExpr.num.isConstant()) {
                throw new Error("Показатель степени должен быть числом");
            }
            const expFrac = expExpr.num.constValue();
            if (!expFrac.isInt()) {
                throw new Error("Показатель степени должен быть целым числом");
            }
            return base.pow(Number(expFrac.n));
        }
        return base;
    }

    function parsePrimary() {
        const tok = peek();
        if (!tok) throw new Error("Незаконченное выражение");

        if (tok.type === "NUM") {
            consume();
            return RatExpr.fromPoly(Poly.const(Frac.fromNumberString(tok.value)));
        }
        if (tok.type === "IDENT") {
            consume();
            return RatExpr.fromPoly(Poly.var(tok.value));
        }
        if (tok.type === "FUNC" && tok.value === "sqrt") {
            consume();
            consume("(");
            const arg = parseAddSub();
            consume(")");
            if (!arg.den.isConstant() || !arg.num.isConstant()) {
                throw new Error("Под корнем должно быть число");
            }
            const val = arg.num.constValue();
            if (val.n < 0n) throw new Error("Корень из отрицательного числа");
            if (val.isZero()) return RatExpr.fromPoly(Poly.zero());

            const { coeff, rad } = simplifyIntSqrt(val.n * val.d);
            const factor = new Frac(coeff, val.d);
            if (rad === 1n) {
                return RatExpr.fromPoly(Poly.const(factor));
            }
            const sqrtVar = Poly.var(`${SQRT_PREFIX}${rad}`);
            return RatExpr.fromPoly(sqrtVar.mul(Poly.const(factor)));
        }
        if (tok.type === "FUNC" && tok.value === "cbrt") {
            consume();
            consume("(");
            const arg = parseAddSub();
            consume(")");
            if (!arg.den.isConstant() || !arg.num.isConstant()) {
                throw new Error("Под корнем должно быть число");
            }
            const val = arg.num.constValue();
            if (val.isZero()) return RatExpr.fromPoly(Poly.zero());
            const { coeff, rad } = simplifyIntCbrt(val.n * val.d * val.d);
            if (rad === 1n) {
                return RatExpr.fromPoly(Poly.const(new Frac(coeff, val.d)));
            }
            throw new Error("Иррациональный кубический корень в выражениях не поддерживается");
        }
        if (tok.type === "(") {
            consume("(");
            const inner = parseAddSub();
            consume(")");
            return inner;
        }
        throw new Error(`Ошибка синтаксиса около «${tok.value}»`);
    }

    const res = parseAddSub();
    if (pos < tokens.length) {
        throw new Error(`Лишний символ «${tokens[pos].value}»`);
    }
    return res;
}

// ===== ЧИСЛЕННОЕ УТОЧНЕНИЕ И ФОРМАТИРОВАНИЕ КОРНЕЙ КУБИЧЕСКОГО УРАВНЕНИЯ =====
function formatApprox(x) {
    if (Math.abs(x) < 1e-11) return "0";
    const nearInt = Math.round(x);
    if (Math.abs(x - nearInt) < 1e-10) return nearInt.toString();
    const rounded = Number(x.toFixed(4));
    return `≈ ${rounded}`;
}

function solveCubicIrrational(aBig, bBig, cBig, dBig) {
    // 1. Чистое кубическое уравнение: a*x^3 + d = 0 -> x^3 = -d/a
    if (bBig === 0n && cBig === 0n) {
        const rhs = new Frac(-dBig, aBig);
        if (rhs.isZero()) return ["0"];
        const { coeff, rad } = simplifyIntCbrt(rhs.n * rhs.d * rhs.d);
        const factor = new Frac(coeff, rhs.d);
        if (rad === 1n) return [factor.toString(true)];

        const approx = Math.cbrt(rhs.toNumber());
        const absCoeff = bigAbs(factor.n);
        const sign = factor.n < 0n ? "-" : "";
        const cStr = absCoeff === 1n ? `∛${rad}` : `${absCoeff}∛${rad}`;
        const exactStr = factor.d === 1n ? `${sign}${cStr}` : `${sign}${cStr}/${factor.d}`;
        return [`${exactStr} (${formatApprox(approx)})`];
    }

    // 2. Общее кубическое уравнение a*x^3 + b*x^2 + c*x + d = 0 (формула Кардано / Виета)
    const a = Number(aBig);
    const b = Number(bBig);
    const c = Number(cBig);
    const d = Number(dBig);

    const b1 = b / a;
    const c1 = c / a;
    const d1 = d / a;

    // Приводим к неполному виду t^3 + p*t + q = 0, где x = t - b1/3
    const p = c1 - (b1 * b1) / 3;
    const q = (2 * b1 * b1 * b1) / 27 - (b1 * c1) / 3 + d1;
    const shift = b1 / 3;

    const delta = (q * q) / 4 + (p * p * p) / 27;
    let rawRoots = [];

    if (delta > 1e-12) {
        const sqrtDelta = Math.sqrt(delta);
        const u = Math.cbrt(-q / 2 + sqrtDelta);
        const v = Math.cbrt(-q / 2 - sqrtDelta);
        rawRoots = [u + v - shift];
    } else if (Math.abs(delta) <= 1e-12) {
        if (Math.abs(q) < 1e-12) {
            rawRoots = [-shift];
        } else {
            const u = Math.cbrt(-q / 2);
            rawRoots = [2 * u - shift, -u - shift];
        }
    } else {
        const r = Math.sqrt(-p / 3);
        const cosArg = Math.max(-1, Math.min(1, (-q / 2) / (r * r * r)));
        const phi = Math.acos(cosArg);
        rawRoots = [
            2 * r * Math.cos(phi / 3) - shift,
            2 * r * Math.cos((phi - 2 * Math.PI) / 3) - shift,
            2 * r * Math.cos((phi - 4 * Math.PI) / 3) - shift,
        ];
    }

    // Уточняем методом Ньютона до максимальной точности
    const refined = rawRoots.map(x0 => {
        let x = x0;
        for (let iter = 0; iter < 5; iter++) {
            const fx = ((x + b1) * x + c1) * x + d1;
            const dfx = (3 * x + 2 * b1) * x + c1;
            if (Math.abs(dfx) < 1e-14) break;
            x -= fx / dfx;
        }
        return x;
    }).sort((x, y) => x - y);

    // Убираем дубликаты
    const unique = [];
    for (const r of refined) {
        if (!unique.some(prev => Math.abs(prev - r) < 1e-8)) {
            unique.push(r);
        }
    }
    return unique.map(formatApprox);
}

// ===== РЕШЕНИЕ УРАВНЕНИЙ =====
function solveUnivariatePoly(poly, varName) {
    const deg = poly.degree(varName);
    if (deg === 0) return [];

    // Приводим коэффициенты к целым числам
    let lcmDen = 1n;
    for (const c of poly.terms.values()) {
        lcmDen = bigLcm(lcmDen, c.d);
    }

    const coeffs = Array(deg + 1).fill(0n);
    for (const [k, c] of poly.terms.entries()) {
        const parsed = parseKey(k);
        if (parsed.some(([v]) => v.startsWith(SQRT_PREFIX))) {
            throw new Error("Уравнения с иррациональными коэффициентами не поддерживаются");
        }
        const exp = parsed.length ? parsed[0][1] : 0;
        coeffs[exp] = (c.n * lcmDen) / c.d;
    }

    if (coeffs[deg] < 0n) {
        for (let i = 0; i <= deg; i++) coeffs[i] = -coeffs[i];
    }

    // 1 степень: bx + c = 0
    if (deg === 1) {
        const root = new Frac(-coeffs[0], coeffs[1]);
        return [root.toString(true)];
    }

    // 2 степень (квадратное): ax^2 + bx + c = 0
    if (deg === 2) {
        const a = coeffs[2];
        const b = coeffs[1];
        const c = coeffs[0];
        const D = b * b - 4n * a * c;

        if (D < 0n) return [];
        if (D === 0n) {
            return [new Frac(-b, 2n * a).toString(true)];
        }

        const { coeff: k, rad: r } = simplifyIntSqrt(D);
        if (r === 1n) {
            const r1 = new Frac(-b - k, 2n * a);
            const r2 = new Frac(-b + k, 2n * a);
            const ordered = (r1.n * r2.d < r2.n * r1.d) ? [r1, r2] : [r2, r1];
            return ordered.map(x => x.toString(true));
        }

        const twoA = 2n * a;
        const g = bigGcd(bigGcd(bigAbs(b), k), twoA);
        const bPrime = -b / g;
        const kPrime = k / g;
        const dPrime = twoA / g;
        const kStr = kPrime === 1n ? `√${r}` : `${kPrime}√${r}`;

        if (bPrime === 0n) {
            if (dPrime === 1n) return [`-${kStr}`, kStr];
            return [`-${kStr}/${dPrime}`, `${kStr}/${dPrime}`];
        }
        if (dPrime === 1n) {
            return [`${bPrime} - ${kStr}`, `${bPrime} + ${kStr}`];
        }
        return [`(${bPrime} - ${kStr})/${dPrime}`, `(${bPrime} + ${kStr})/${dPrime}`];
    }

    // 3 степень и выше: сначала ищем все рациональные корни
    const roots = [];
    let p = poly;

    while (p.degree(varName) > 2) {
        const c0 = p.evalAt(varName, new Frac(0n)).constValue();
        let foundRoot = null;

        if (c0.isZero()) {
            foundRoot = new Frac(0n);
        } else {
            const degCur = p.degree(varName);
            let lcm = 1n;
            for (const c of p.terms.values()) lcm = bigLcm(lcm, c.d);
            const cLead = bigAbs((p.terms.get(`${varName}^${degCur}`).n * lcm) / p.terms.get(`${varName}^${degCur}`).d);
            const cConst = bigAbs((c0.n * lcm) / c0.d);

            const divs = (n) => {
                const small = [];
                const large = [];
                for (let d = 1n; d * d <= n && d <= 50000n; d++) {
                    if (n % d === 0n) {
                        small.push(d);
                        if (d * d !== n) large.push(n / d);
                    }
                }
                return [...small, ...large.reverse()];
            };

            const pDivs = divs(cConst);
            const qDivs = divs(cLead);
            let checks = 0;

            outer: for (const pv of pDivs) {
                for (const qv of qDivs) {
                    if (++checks > 4000) break outer;
                    for (const sign of [1n, -1n]) {
                        const cand = new Frac(sign * pv, qv);
                        if (p.evalAt(varName, cand).isZero()) {
                            foundRoot = cand;
                            break outer;
                        }
                    }
                }
            }
        }

        if (!foundRoot) break;
        roots.push(foundRoot.toString(true));

        // Делим многочлен на (x - foundRoot) по схеме Горнера
        const dCur = p.degree(varName);
        const curCoeffs = Array(dCur + 1).fill(new Frac(0n));
        for (const [k, c] of p.terms.entries()) {
            const exp = k ? parseKey(k)[0][1] : 0;
            curCoeffs[exp] = c;
        }
        const nextCoeffs = Array(dCur).fill(new Frac(0n));
        let rem = new Frac(0n);
        for (let i = dCur; i >= 1; i--) {
            const val = curCoeffs[i].add(rem);
            nextCoeffs[i - 1] = val;
            rem = val.mul(foundRoot);
        }
        const nextMap = new Map();
        for (let i = 0; i < dCur; i++) {
            if (!nextCoeffs[i].isZero()) {
                nextMap.set(i === 0 ? "" : `${varName}^${i}`, nextCoeffs[i]);
            }
        }
        p = new Poly(nextMap);
    }

    const remDeg = p.degree(varName);
    if (remDeg > 0 && remDeg <= 2) {
        roots.push(...solveUnivariatePoly(p, varName));
    } else if (remDeg === 3) {
        // Если кубический многочлен не имеет рациональных корней — решаем аналитически/численно
        let lcm = 1n;
        for (const c of p.terms.values()) lcm = bigLcm(lcm, c.d);
        const getC = (exp) => {
            const c = p.terms.get(exp === 0 ? "" : `${varName}^${exp}`);
            return c ? (c.n * lcm) / c.d : 0n;
        };
        roots.push(...solveCubicIrrational(getC(3), getC(2), getC(1), getC(0)));
    }

    return [...new Set(roots)];
}

function solveMath(rawText) {
    const text = cleanInput(rawText);
    if (!text) return "Введи пример или уравнение.";

    try {
        if (text.includes("=")) {
            const parts = text.split("=");
            if (parts.length !== 2) {
                return "Ошибка: в уравнении должен быть один знак '='";
            }

            const lhs = parseExpression(parts[0]);
            const rhs = parseExpression(parts[1]);
            const diff = lhs.sub(rhs);
            const num = diff.num;
            const vars = [...new Set([...num.getVars(), ...diff.den.getVars()])].sort();

            const lines = [`Уравнение: ${diff.toString()} = 0`];

            if (vars.length === 0) {
                lines.push(num.isZero() ? "Ответ: x — любое число" : "Ответ: корней нет");
                return lines.join("\n");
            }

            if (vars.length === 1) {
                const v = vars[0];
                if (num.isZero()) {
                    lines.push("Ответ: x — любое число (кроме ОДЗ)");
                    return lines.join("\n");
                }
                const rawRoots = solveUnivariatePoly(num, v);
                // Проверка ОДЗ (знаменатель не должен обращаться в ноль)
                const validRoots = rawRoots.filter(rStr => {
                    if (rStr.includes("√") || rStr.includes("∛") || rStr.includes("≈")) return true;
                    const plain = rStr.split(" ")[0];
                    const frac = plain.includes("/")
                        ? new Frac(...plain.split("/").map(BigInt))
                        : new Frac(BigInt(plain));
                    return !lhs.den.evalAt(v, frac).isZero() && !rhs.den.evalAt(v, frac).isZero();
                });

                lines.push(
                    validRoots.length
                        ? `Ответ: ${v} = ${validRoots.join(", ")}`
                        : "Ответ: действительных корней нет"
                );
                return lines.join("\n");
            }

            // Несколько переменных: выражаем первую переменную
            const v = vars[0];
            if (num.degree(v) === 1) {
                let coeffV = Poly.zero();
                let rest = Poly.zero();
                for (const [k, c] of num.terms.entries()) {
                    const parsed = parseKey(k);
                    const hasV = parsed.find(([name]) => name === v);
                    if (hasV) {
                        const otherKey = buildKey(parsed.filter(([name]) => name !== v));
                        coeffV = coeffV.add(new Poly(new Map([[otherKey, c]])));
                    } else {
                        rest = rest.add(new Poly(new Map([[k, c]])));
                    }
                }
                const expr = new RatExpr(rest.neg(), coeffV);
                lines.push(`Выражено ${v}: ${v} = ${expr.toString()}`);
            } else {
                lines.push("Ответ: в действительных числах не выражается");
            }
            return lines.join("\n");
        }

        // Обычное выражение (без '=')
        const expr = parseExpression(text);
        const vars = expr.num.getVars();

        if (expr.den.isConstant() && vars.length === 0) {
            const val = expr.num.constValue();
            if (expr.num.isConstant()) {
                return `Ответ: ${val.toString(true)}`;
            }
        }

        const lines = [`Упрощено: ${expr.toString()}`];
        if (expr.den.isConstant() && vars.length === 1) {
            const v = vars[0];
            const roots = solveUnivariatePoly(expr.num, v);
            if (roots.length) {
                lines.push(`Если = 0: ${v} = ${roots.join(", ")}`);
            }
        }
        return lines.join("\n");

    } catch (err) {
        return `Ошибка ввода: ${err.message}`;
    }
}

// ===== ПРИВЯЗКА К ИНТЕРФЕЙСУ =====
document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("expr-input");
    const btn = document.getElementById("solve-btn");
    const out = document.getElementById("result-text");

    const run = () => {
        out.textContent = solveMath(input.value);
    };

    btn.addEventListener("click", run);
    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") run();
    });
});
