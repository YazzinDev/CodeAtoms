program test19;
var x: integer;
begin
  x := 10;
  if x > 5 then
    if x < 20 then
      writeln('ok')
    else
      writeln('fail')
  else
    writeln('fail');
end.