program funcs;
function add(a, b: integer): integer;
begin
  add := a + b;
end;
begin
  writeln('Result:');
  add(5, 10);
end.