"""Safe, deterministic mathematical verification tools powered by SymPy.

Security guarantees:
- NEVER calls Python `eval()` or `exec()`.
- Rejects dunder attributes, imports, lambdas, or non-mathematical syntax.
- Parses expressions strictly with SymPy `parse_expr` and an explicit math allowlist.
"""

from __future__ import annotations

import re
from typing import Any

try:
    import sympy as sp
    from sympy.parsing.sympy_parser import (
        convert_xor,
        implicit_multiplication_application,
        parse_expr,
        standard_transformations,
    )

    SYMPY_AVAILABLE = True
except ImportError:  # pragma: no cover - fallback when sympy is not installed locally
    sp = None  # type: ignore[assignment]
    SYMPY_AVAILABLE = False

_FORBIDDEN_RE = re.compile(
    r"(__|\bimport\b|\bexec\b|\beval\b|\bopen\b|\blambda\b|\bos\b|\bsys\b|;|\[|\]|\{|\})",
    flags=re.IGNORECASE,
)

_SUPERSCRIPT_MAP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺", "0123456789-+")
_TRANSFORMATIONS = (
    standard_transformations + (implicit_multiplication_application, convert_xor)
    if SYMPY_AVAILABLE
    else ()
)


def _normalize_latex_fractions(expr: str) -> str:
    """Convert simple `\\frac{a}{b}` expressions into `((a)/(b))` iteratively."""
    pattern = re.compile(r"\\d?frac\{([^{}]+)\}\{([^{}]+)\}")
    previous = None
    current = expr
    while current != previous:
        previous = current
        current = pattern.sub(r"((\1)/(\2))", current)
    return current


def normalize_math_expr(raw: str) -> str:
    """Normalize common handwriting/LaTeX math notation into SymPy-parseable form."""
    text = raw.strip()
    text = text.replace("$", "")
    text = _normalize_latex_fractions(text)
    text = re.sub(r"\\sqrt\{([^{}]+)\}", r"sqrt(\1)", text)
    text = text.replace("\\cdot", "*").replace("\\times", "*").replace("·", "*").replace("×", "*")
    text = text.replace("−", "-").replace("–", "-")
    text = text.replace("\\left", "").replace("\\right", "")
    text = text.replace("\\pi", "pi").replace("π", "pi")
    for fn in ("sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "ln", "log", "exp"):
        text = text.replace(f"\\{fn}", fn)
    text = text.replace("arcsin", "asin").replace("arccos", "acos").replace("arctan", "atan")

    # Convert Unicode superscripts such as x² -> x**(2)
    def _replace_sup(match: re.Match[str]) -> str:
        converted = match.group(0).translate(_SUPERSCRIPT_MAP)
        return f"**({converted})"

    text = re.sub(r"[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+", _replace_sup, text)
    text = text.replace("{", "(").replace("}", ")")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _safe_parse(raw: str) -> Any:
    if not SYMPY_AVAILABLE:
        raise RuntimeError("SymPy kurulu degil.")
    if not raw or len(raw) > 300:
        raise ValueError("Ifade bos veya cok uzun.")
    normalized = normalize_math_expr(raw)
    if _FORBIDDEN_RE.search(normalized):
        raise ValueError("Ifade izin verilmeyen karakter/anahtar kelime iceriyor.")

    allowed: dict[str, Any] = {
        "sin": sp.sin,
        "cos": sp.cos,
        "tan": sp.tan,
        "cot": sp.cot,
        "sec": sp.sec,
        "csc": sp.csc,
        "asin": sp.asin,
        "acos": sp.acos,
        "atan": sp.atan,
        "sinh": sp.sinh,
        "cosh": sp.cosh,
        "tanh": sp.tanh,
        "exp": sp.exp,
        "log": sp.log,
        "ln": sp.log,
        "sqrt": sp.sqrt,
        "abs": sp.Abs,
        "Abs": sp.Abs,
        "pi": sp.pi,
        "e": sp.E,
        "E": sp.E,
        "oo": sp.oo,
    }
    # Allow single-letter mathematical variables (x, y, z, t, u, v, n, a, b, c, k, r, m, C)
    for ch in "abcdfghijklmnopqrstuvwxyzABC":
        if ch not in allowed:
            allowed[ch] = sp.Symbol(ch)

    safe_globals: dict[str, Any] = {
        "__builtins__": {},
        "Symbol": sp.Symbol,
        "Integer": sp.Integer,
        "Float": sp.Float,
        "Rational": sp.Rational,
        "Function": sp.Function,
        "Number": sp.Number,
        "Add": sp.Add,
        "Mul": sp.Mul,
        "Pow": sp.Pow,
    }

    return parse_expr(
        normalized,
        local_dict=allowed,
        global_dict=safe_globals,
        transformations=_TRANSFORMATIONS,
        evaluate=True,
    )


def _expressions_equal(a: Any, b: Any) -> bool:
    diff = sp.simplify(a - b)
    if diff == 0:
        return True
    if sp.simplify(sp.expand(a) - sp.expand(b)) == 0:
        return True
    if sp.simplify(sp.trigsimp(a - b)) == 0:
        return True
    # Numerical spot-check fallback for transcendental identities
    free_syms = sorted(diff.free_symbols, key=lambda s: s.name)
    if len(free_syms) <= 2:
        sample_points = [0.37, 0.73, 1.19, 1.63]
        try:
            for idx, val in enumerate(sample_points):
                subs = {sym: val + 0.13 * i for i, sym in enumerate(free_syms)}
                numeric = complex(diff.evalf(subs=subs))
                if abs(numeric) > 1e-6:
                    return False
            return True
        except Exception:
            return False
    return False


def verify_derivative(expression: str, student_answer: str, variable: str = "x", order: int = 1) -> dict[str, Any]:
    """Verify whether `student_answer` equals d^order/d(variable)^order of `expression`."""
    if not SYMPY_AVAILABLE:
        return {"supported": False, "verified": False, "reason": "SymPy kurulu degil"}
    try:
        var = sp.Symbol(variable.strip() or "x")
        ord_int = max(1, min(4, int(order)))
        expr = _safe_parse(expression)
        expected = sp.simplify(sp.diff(expr, var, ord_int))
        student = _safe_parse(student_answer)
        is_correct = _expressions_equal(expected, student)
        result: dict[str, Any] = {
            "supported": True,
            "verified": True,
            "operation": "derivative",
            "is_correct": is_correct,
            "expected": str(expected),
            "expected_latex": sp.latex(expected),
            "student_parsed": str(student),
        }
        if not is_correct:
            ratio = None
            try:
                if student != 0:
                    ratio = sp.simplify(expected / student)
            except Exception:
                ratio = None
            if ratio is not None:
                result["missing_factor_or_ratio"] = str(ratio)
        return result
    except Exception as exc:
        return {"supported": False, "verified": False, "operation": "derivative", "reason": str(exc)}


def verify_integral(expression: str, student_answer: str, variable: str = "x") -> dict[str, Any]:
    """Verify whether d/d(variable)(student_answer) == expression (constant C invariant)."""
    if not SYMPY_AVAILABLE:
        return {"supported": False, "verified": False, "reason": "SymPy kurulu degil"}
    try:
        var = sp.Symbol(variable.strip() or "x")
        integrand = _safe_parse(expression)
        student = _safe_parse(student_answer)
        student_deriv = sp.simplify(sp.diff(student, var))
        is_correct = _expressions_equal(integrand, student_deriv)
        expected = sp.integrate(integrand, var)
        return {
            "supported": True,
            "verified": True,
            "operation": "integral",
            "is_correct": is_correct,
            "expected": f"{expected} + C",
            "expected_latex": f"{sp.latex(expected)} + C",
            "student_derivative": str(student_deriv),
        }
    except Exception as exc:
        return {"supported": False, "verified": False, "operation": "integral", "reason": str(exc)}


def verify_equivalence(expr_a: str, expr_b: str) -> dict[str, Any]:
    """Verify whether two algebraic/trigonometric expressions are mathematically equivalent."""
    if not SYMPY_AVAILABLE:
        return {"supported": False, "verified": False, "reason": "SymPy kurulu degil"}
    try:
        a = _safe_parse(expr_a)
        b = _safe_parse(expr_b)
        is_eq = _expressions_equal(a, b)
        diff = sp.simplify(a - b)
        return {
            "supported": True,
            "verified": True,
            "operation": "equivalence",
            "is_correct": is_eq,
            "difference": str(diff),
            "expr_a_parsed": str(a),
            "expr_b_parsed": str(b),
        }
    except Exception as exc:
        return {"supported": False, "verified": False, "operation": "equivalence", "reason": str(exc)}


def verify_equation(equation: str, student_step_or_solution: str, variable: str = "x") -> dict[str, Any]:
    """Verify an equation step (`lhs = rhs`) or candidate solution (`x = 3` or `3`)."""
    if not SYMPY_AVAILABLE:
        return {"supported": False, "verified": False, "reason": "SymPy kurulu degil"}
    try:
        var = sp.Symbol(variable.strip() or "x")
        if "=" not in equation:
            return {"supported": False, "verified": False, "reason": "Denklem '=' icermelidir."}
        lhs1, rhs1 = equation.split("=", 1)
        eq1 = sp.Eq(_safe_parse(lhs1), _safe_parse(rhs1))
        sol1 = sp.solve(eq1, var)

        if "=" in student_step_or_solution:
            lhs2, rhs2 = student_step_or_solution.split("=", 1)
            eq2 = sp.Eq(_safe_parse(lhs2), _safe_parse(rhs2))
            sol2 = sp.solve(eq2, var)
            same_solutions = set(sp.simplify(s) for s in sol1) == set(sp.simplify(s) for s in sol2)
            return {
                "supported": True,
                "verified": True,
                "operation": "equation",
                "is_correct": same_solutions,
                "expected_solutions": [str(s) for s in sol1],
                "student_solutions": [str(s) for s in sol2],
            }

        candidate = _safe_parse(student_step_or_solution)
        satisfied = sp.simplify((eq1.lhs - eq1.rhs).subs(var, candidate)) == 0
        return {
            "supported": True,
            "verified": True,
            "operation": "equation",
            "is_correct": bool(satisfied),
            "expected_solutions": [str(s) for s in sol1],
            "candidate": str(candidate),
        }
    except Exception as exc:
        return {"supported": False, "verified": False, "operation": "equation", "reason": str(exc)}


def verify_arithmetic(expression: str, student_answer: str | None = None) -> dict[str, Any]:
    """Safely evaluate a numeric/symbolic arithmetic expression without `eval()`."""
    if not SYMPY_AVAILABLE:
        return {"supported": False, "verified": False, "reason": "SymPy kurulu degil"}
    try:
        val = sp.simplify(_safe_parse(expression))
        out: dict[str, Any] = {
            "supported": True,
            "verified": True,
            "operation": "arithmetic",
            "expected": str(val),
            "expected_latex": sp.latex(val),
        }
        if val.is_number:
            out["decimal"] = str(val.evalf(6))
        if student_answer is not None and student_answer.strip():
            student = sp.simplify(_safe_parse(student_answer))
            out["is_correct"] = _expressions_equal(val, student)
            out["student_parsed"] = str(student)
        return out
    except Exception as exc:
        return {"supported": False, "verified": False, "operation": "arithmetic", "reason": str(exc)}


def run_verify_math(args: dict[str, Any]) -> dict[str, Any]:
    """Unified dispatcher for Claude's `verify_math` tool."""
    op = str(args.get("operation", "")).strip().lower()
    expression = str(args.get("expression", "")).strip()
    student_answer = str(args.get("student_answer", "")).strip()
    variable = str(args.get("variable", "x")).strip() or "x"
    order = int(args.get("order", 1) or 1)

    if op == "derivative":
        return verify_derivative(expression, student_answer, variable=variable, order=order)
    if op == "integral":
        return verify_integral(expression, student_answer, variable=variable)
    if op == "equivalence":
        return verify_equivalence(expression, student_answer)
    if op == "equation":
        return verify_equation(expression, student_answer, variable=variable)
    if op == "arithmetic":
        return verify_arithmetic(expression, student_answer or None)
    return {
        "supported": False,
        "verified": False,
        "reason": f"Bilinmeyen operation: {op}. Gecerli degerler: derivative, integral, equivalence, equation, arithmetic.",
    }


VERIFY_MATH_TOOL_SCHEMA: dict[str, Any] = {
    "name": "verify_math",
    "description": (
        "SymPy ile deterministik matematiksel dogrulama yapar (turev, integral, cebirsel denklik, "
        "denklem gecisi, aritmetik). Yalnizca matematik/fizik/sayisal adimlar varsa cagir; "
        "sozel/Ingilizce/tarih notlarinda cagirma."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "operation": {
                "type": "string",
                "enum": ["derivative", "integral", "equivalence", "equation", "arithmetic"],
                "description": "Yapilacak dogrulama turu.",
            },
            "expression": {
                "type": "string",
                "description": (
                    "Kaynak ifade veya denklem. Ornekler: derivative icin 'sin(x^2)', "
                    "equivalence icin ilk ifade, equation icin '2*x + 4 = 10'."
                ),
            },
            "student_answer": {
                "type": "string",
                "description": "Ogrencinin yazdigi sonuc veya sonraki adim (ornegin 'cos(x^2)').",
            },
            "variable": {
                "type": "string",
                "description": "Degisken adi (varsayilan 'x').",
                "default": "x",
            },
            "order": {
                "type": "integer",
                "description": "Turev mertebesi (varsayilan 1).",
                "default": 1,
            },
        },
        "required": ["operation", "expression"],
    },
}
