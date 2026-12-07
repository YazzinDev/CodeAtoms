program FunctionCall;
function add(a, b: integer): integer;
begin
  add := a + b;
end;

begin
  writeln(add(5, 10));
end.
