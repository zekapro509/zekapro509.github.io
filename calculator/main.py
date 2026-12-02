import re
import sympy as sp
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    rationalize,
    split_symbols,
    standard_transformations,
)

TRANS = standard_transformations + (
    split_symbols,
    implicit_multiplication_application,
    convert_xor,
    rationalize,
)


def clean_input(text: str) -> str:
    text = text.strip()
    for mul_sign in ("•", "·", "∙", "×"):
        text = text.replace(mul_sign, "*")
    text = text.replace(":", "/")
    text = text.replace("−", "-").replace("–", "-").replace("—", "-")
    text = (
        text.replace("х", "x")
        .replace("Х", "X")
        .replace("у", "y")
        .replace("У", "Y")
    )
    text = re.sub(r"√\s*([0-9a-zA-Z]+)", r"sqrt(\1)", text)
    text = text.replace("√", "sqrt")
    text = re.sub(r"(\d),(\d)", r"\1.\2", text)
    text = re.sub(
        r"(?<![\d/.])(\d+)\s+(\d+)\s*/\s*(\d+)(?![\d/.])",
        r"(\1+\2/\3)",
        text,
    )
    return text


def fmt(expr) -> str:
    if isinstance(expr, sp.Rational) and not expr.is_Integer:
        p, q = expr.p, expr.q
        if abs(p) > q:
            sign = "-" if p < 0 else ""
            whole, rem = divmod(abs(p), q)
            return f"{p}/{q} ({sign}{whole} {rem}/{q})"
        return f"{p}/{q}"

    s = str(expr).replace("**", "^")
    s = re.sub(r"sqrt\(([a-zA-Z0-9]+)\)", r"√\1", s)
    s = s.replace("sqrt(", "√(")
    s = re.sub(r"(?<=\d)\*(?=\d)", "·", s)
    s = s.replace("*", "")
    s = re.sub(r"(√[a-zA-Z])(?=[a-zA-Z])", r"\1·", s)
    return s


def fmt_roots(solutions) -> str:
    return ", ".join(fmt(sol) for sol in solutions)


def filter_real(solutions):
    return [
        s
        for s in solutions
        if not s.has(sp.I, sp.Piecewise, sp.ConditionSet)
        and s.is_real is not False
    ]


def solve_math(raw_text: str) -> str:
    text = clean_input(raw_text)
    if not text:
        return "Введи пример или уравнение."

    try:
        if "=" in text:
            if text.count("=") != 1:
                return "Ошибка: в уравнении должен быть один знак '='"

            left_s, right_s = text.split("=")
            lhs = parse_expr(left_s, transformations=TRANS)
            rhs = parse_expr(right_s, transformations=TRANS)
            diff = lhs - rhs

            if sp.denom(sp.together(diff)).free_symbols:
                combined = sp.cancel(diff)
            else:
                combined = sp.expand(diff)

            vars_ = sorted(combined.free_symbols, key=lambda s: s.name)
            lines = [f"Уравнение: {fmt(combined)} = 0"]

            if not vars_:
                is_zero = sp.simplify(diff) == 0
                lines.append(
                    "Ответ: x — любое число (кроме ОДЗ)"
                    if is_zero
                    else "Ответ: корней нет"
                )
            elif len(vars_) == 1:
                var = vars_[0]
                real_sols = filter_real(sp.solve(diff, var))
                lines.append(
                    f"Ответ: {var} = {fmt_roots(real_sols)}"
                    if real_sols
                    else "Ответ: действительных корней нет"
                )
            else:
                var = vars_[0]
                real_sols = filter_real(sp.solve(diff, var))
                lines.append(
                    f"Выражено {var}: {var} = {fmt_roots(real_sols)}"
                    if real_sols
                    else "Ответ: в действительных числах не выражается"
                )
            return "\n".join(lines)

        expr = sp.expand(parse_expr(text, transformations=TRANS))
        vars_ = sorted(expr.free_symbols, key=lambda s: s.name)

        if not vars_:
            return f"Ответ: {fmt(expr)}"

        lines = [f"Упрощено: {fmt(expr)}"]
        if len(vars_) == 1:
            real_sols = filter_real(sp.solve(expr, vars_[0]))
            if real_sols:
                lines.append(f"Если = 0: {vars_[0]} = {fmt_roots(real_sols)}")
        return "\n".join(lines)

    except Exception as e:
        return f"Ошибка ввода: {e}"


# ===== РЕЖИМ БРАУЗЕРА (PYSCRIPT) =====
try:
    from pyscript import document, when

    status_el = document.querySelector("#status")
    if status_el:
        status_el.style.display = "none"

    def solve_web(event=None):
        inp = document.querySelector("#expr-input")
        out = document.querySelector("#result-text")
        out.innerText = solve_math(inp.value)

    @when("keydown", "#expr-input")
    def on_enter(event):
        if event.key == "Enter":
            solve_web()

# ===== РЕЖИМ КОНСОЛИ (ПК / PYDROID 3) =====
except ImportError:
    if __name__ == "__main__":
        while True:
            s = input("> ")
            if s.lower() in ("выход", "exit", "q"):
                break
            print(solve_math(s) + "\n")
