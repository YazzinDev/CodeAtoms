program test20;
var i, j: integer;
begin
  i := 0;
  while i < 3 do
  begin
    j := 0;
    while j < 2 do
    begin
      writeln(i + j);
      j := j + 1;
    end;
    i := i + 1;
  end;
end.