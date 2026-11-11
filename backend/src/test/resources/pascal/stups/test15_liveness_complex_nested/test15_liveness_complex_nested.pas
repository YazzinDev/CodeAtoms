program ComplexNested;
var a, b, c, d, i, res : integer;
begin
  a := 10;
  b := 20;
  i := 0;
  while i < 5 do
  begin
    if i > 2 then
    begin
      c := a + b + i;
      d := c + 1;
    end
    else
    begin
      d := a + i;
      c := b + d;
    end;
    res := c + d;
    i := i + 1;
  end;
end.