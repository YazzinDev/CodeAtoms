program SumLoop;
var n, total: integer;
begin
  n := 3;
  total := 0;
  while n > 0 do
  begin
    total := total + n;
    n := n - 1;
  end;
  writeln(total);
end.
