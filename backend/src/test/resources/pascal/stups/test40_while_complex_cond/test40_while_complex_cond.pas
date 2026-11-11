program test40;
var i: integer;
begin
  i := 0;
  while (i < 10) and (i <> 5) do
  begin
    writeln(i);
    i := i + 1;
  end;
end.