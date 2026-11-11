program test27;
var x: integer;
procedure p(x: integer);
begin
  writeln(x);
end;
begin
  x := 10;
  p(20);
  writeln(x);
end.