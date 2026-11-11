program test17;
var a, b: boolean;
begin
  a := true;
  b := false;
  if a or b then writeln('ok') else writeln('fail');
end.