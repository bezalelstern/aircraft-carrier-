// The light of the sun on the ship, worked out only where it can arrive. three.js reads the
// shadow map 17 times for every pixel, also on the sides that face away from the sun, where the
// result is multiplied by zero. Reads of level 0 may be skipped inside a condition. A plain read
// may not: Direct3D then works out both sides. The map has no smaller copies, so level 0 is all of it.
import * as T from 'three'
const chunks=T.ShaderChunk
function change(name,from,to){
 if(!chunks[name].includes(from))throw Error('three.js changed '+name)
 chunks[name]=chunks[name].replace(from,to)
}
export function shadowReads(){
 change('shadowmap_pars_fragment','unpackRGBAToDepth( texture2D( depths, uv ) )','unpackRGBAToDepth( textureLod( depths, uv, 0. ) )')
 // The middle and the corners first. Where all five agree the other twelve agree too.
 change('shadowmap_pars_fragment',`			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +`,`			shadow =
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z );
			if ( shadow < .5 ) shadow = 0.;
			else if ( shadow > 4.5 ) shadow = 1.;
			else shadow = ( shadow +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +`)
 change('shadowmap_pars_fragment',`				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +`,`				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +`)
 change('shadowmap_pars_fragment',`				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );`,`				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );`)
 change('lights_fragment_begin','directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
 `#ifdef USE_CLEARCOAT
		if ( receiveShadow )
		#else
		if ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0. )
		#endif
			directLight.color *= getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );`)
}
