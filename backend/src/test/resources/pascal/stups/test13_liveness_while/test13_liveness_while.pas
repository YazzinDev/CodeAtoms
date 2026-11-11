program LoopTest;
var i, total : integer;
begin
  i := 0;
  total := 0;
  while i < 10 do
  begin
    total := total + i;
    i := i + 1;
  end;
end.