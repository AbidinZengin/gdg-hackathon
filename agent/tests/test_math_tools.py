"""Unit tests for deterministic SymPy verification tools (zero LLM API calls)."""

from __future__ import annotations

import unittest

from agent.tools.math_tools import (
    SYMPY_AVAILABLE,
    normalize_math_expr,
    run_verify_math,
    verify_arithmetic,
    verify_derivative,
    verify_equation,
    verify_equivalence,
    verify_integral,
)


class NormalizeTests(unittest.TestCase):
    def test_latex_and_unicode_normalization(self) -> None:
        self.assertEqual(normalize_math_expr(r"\frac{1}{2}\sin(x^2)"), "((1)/(2))sin(x^2)")
        self.assertEqual(normalize_math_expr("cos(x²) · 2x"), "cos(x**(2)) * 2x")


@unittest.skipUnless(SYMPY_AVAILABLE, "SymPy not installed in current interpreter")
class SymPyToolTests(unittest.TestCase):
    def test_chain_rule_missing_inner_derivative(self) -> None:
        res = verify_derivative("sin(x^2)", "cos(x^2)", variable="x")
        self.assertTrue(res["verified"])
        self.assertFalse(res["is_correct"])
        self.assertEqual(res["missing_factor_or_ratio"], "2*x")

    def test_chain_rule_correct(self) -> None:
        res = verify_derivative("sin(x^2)", "2*x*cos(x^2)", variable="x")
        self.assertTrue(res["verified"])
        self.assertTrue(res["is_correct"])

    def test_integral_with_constant_c(self) -> None:
        res = verify_integral("2*x*cos(x^2)", "sin(x^2) + C", variable="x")
        self.assertTrue(res["verified"])
        self.assertTrue(res["is_correct"])

    def test_equivalence_trig_identity(self) -> None:
        res = verify_equivalence("sin(x)^2 + cos(x)^2", "1")
        self.assertTrue(res["verified"])
        self.assertTrue(res["is_correct"])

    def test_equation_step(self) -> None:
        ok = verify_equation("2*x + 4 = 10", "x = 3")
        self.assertTrue(ok["verified"])
        self.assertTrue(ok["is_correct"])
        bad = verify_equation("2*x + 4 = 10", "x = 7")
        self.assertTrue(bad["verified"])
        self.assertFalse(bad["is_correct"])

    def test_arithmetic_and_injection_rejection(self) -> None:
        ok = verify_arithmetic("3/4 + 1/4", "1")
        self.assertTrue(ok["verified"])
        self.assertTrue(ok["is_correct"])

        blocked = run_verify_math(
            {"operation": "arithmetic", "expression": "__import__('os').system('echo hi')"}
        )
        self.assertFalse(blocked["verified"])
        self.assertFalse(blocked["supported"])


if __name__ == "__main__":
    unittest.main()
