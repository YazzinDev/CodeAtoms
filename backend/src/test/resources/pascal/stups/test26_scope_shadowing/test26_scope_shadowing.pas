program test26;
var x: integer;
procedure p;
var x: integer;
begin
  x := 20;
  writeln(x);
end;
begin
  x := 10;
  p();
  writeln(x);
end.