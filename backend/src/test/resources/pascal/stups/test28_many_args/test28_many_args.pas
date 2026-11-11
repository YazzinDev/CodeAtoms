program test28;
function sum(a, b, c, d, e: integer): integer;
begin
  sum := a + b + c + d + e;
end;
begin
  writeln(sum(1, 2, 3, 4, 5));
end.