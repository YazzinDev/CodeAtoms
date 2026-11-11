program Params;
function F(p: integer): integer;
var L: integer;
begin
    writeln(p);
    L := 10;
    F := L + p;
end;
begin
    writeln(F(1));
end.