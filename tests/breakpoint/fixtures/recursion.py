def f(n):
    if n == 0:
        raise ValueError("deep")
    return f(n - 1)
try:
    f(150)
except ValueError as e:
    print("caught", e)
def g():
    return g()
try:
    g()
except RecursionError as e:
    print("RecursionError")
print("still here")
